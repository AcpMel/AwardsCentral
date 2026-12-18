
import json
import secrets
import urllib.error
import urllib.parse
import urllib.request

from datetime import timedelta

from .turnstile import verify_turnstile_request

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db.models import Q
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone

from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from .models import AccessAuditLog, Customer, PasswordResetCode

from .serializers import (
    RegisterSerializer,
    CustomerProfileSerializer,
    CustomerAccountListSerializer,
    CustomerListSerializer,
    CustomerLoginSerializer,
    ChangePasswordSerializer,
    AdminLoginSerializer,
    AdminSignupSerializer,
)

from .customer_authentication import (
    CustomerJWTAuthentication,
    CustomerRefreshToken,
)

from .rbac_permissions import (
    get_user_permission_codes,
    user_has_permission,
)


User = get_user_model()


# =====================================================
# ADMIN LOGIN
# Authenticates exclusively against accounts_user
# =====================================================

class AdminLoginView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "auth"

    def post(self, request):

        serializer = AdminLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        admin = serializer.validated_data["admin"]

        refresh = RefreshToken.for_user(admin)
        access = refresh.access_token

        permission_codes = get_user_permission_codes(admin)

        return Response(
            {
                "access": str(access),
                "refresh": str(refresh),
                "user": {
                    "id": admin.id,
                    "email": admin.email,
                    "first_name": admin.first_name,
                    "last_name": admin.last_name,
                    "is_staff": admin.is_staff,
                    "is_superuser": admin.is_superuser,
                    "permissions": sorted(list(permission_codes)),
                },
            },
            status=status.HTTP_200_OK,
        )


# =====================================================
# CUSTOMER REGISTRATION
# =====================================================

class RegisterView(generics.CreateAPIView):

    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "auth"

    @transaction.atomic
    def create(self, request, *args, **kwargs):

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        customer = serializer.save()

        return Response(
            {
                "detail": "Customer account created successfully.",
                "customer": CustomerProfileSerializer(customer).data,
            },
            status=status.HTTP_201_CREATED,
        )


# =====================================================
# CUSTOMER LOGIN
# =====================================================

class CustomerLoginView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "auth"

    def post(self, request):

        serializer = CustomerLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        customer = serializer.validated_data["customer"]

        refresh = CustomerRefreshToken.for_customer(customer)
        access = refresh.access_token

        return Response(
            {
                "access": str(access),
                "refresh": str(refresh),
                "customer": CustomerProfileSerializer(customer).data,
            },
            status=status.HTTP_200_OK,
        )


# =====================================================
# CUSTOMER TOKEN REFRESH
# =====================================================

class CustomerTokenRefreshView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):

        refresh_token = request.data.get("refresh")

        if not refresh_token:
            return Response(
                {"detail": "Refresh token is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:

            token = CustomerRefreshToken(refresh_token)

            customer_id = token.get("customer_id")

            if not customer_id:
                raise TokenError("Invalid customer refresh token.")

            Customer.objects.get(
                pk=customer_id,
                is_active=True,
            )

            access = token.access_token

            return Response(
                {"access": str(access)},
                status=status.HTTP_200_OK,
            )

        except (
            TokenError,
            Customer.DoesNotExist,
            ValueError,
            TypeError,
        ):

            return Response(
                {"detail": "Invalid or expired customer refresh token."},
                status=status.HTTP_401_UNAUTHORIZED,
            )


# =====================================================
# CUSTOMER PROFILE
# =====================================================

class CustomerProfileView(generics.RetrieveUpdateAPIView):

    serializer_class = CustomerProfileSerializer
    permission_classes = [IsAuthenticated]
    authentication_classes = [CustomerJWTAuthentication]

    def get_object(self):
        return self.request.user


# =====================================================
# CHANGE CUSTOMER PASSWORD
# =====================================================

class ChangePasswordView(APIView):

    permission_classes = [IsAuthenticated]
    authentication_classes = [CustomerJWTAuthentication]

    def post(self, request):

        serializer = ChangePasswordSerializer(
            data=request.data,
            context={"request": request},
        )

        serializer.is_valid(raise_exception=True)

        customer = request.user

        customer.set_password(
            serializer.validated_data["new_password"]
        )

        customer.save(update_fields=["password"])

        return Response(
            {"detail": "Password changed successfully."},
            status=status.HTTP_200_OK,
        )


# =====================================================
# ADMIN PROFILES LIST
# Lists internal administrator/system accounts
# =====================================================

class CustomerAccountListView(generics.ListAPIView):

    serializer_class = CustomerAccountListSerializer
    permission_classes = [IsAuthenticated]
    authentication_classes = [JWTAuthentication]

    def get_queryset(self):

        user = self.request.user

        if not (
            user.is_superuser
            or user.is_staff
            or user_has_permission(user, "users.roles.view")
        ):
            raise PermissionDenied(
                "You do not have permission to view users."
            )

        queryset = User.objects.all().order_by("-date_joined")
        search = (self.request.query_params.get("search") or "").strip()
        if search:
            queryset = queryset.filter(
                Q(email__icontains=search)
                | Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
            )

        access = (self.request.query_params.get("access") or "").strip().lower()
        if access == "admin":
            queryset = queryset.filter(Q(is_staff=True) | Q(is_superuser=True))
        elif access == "pending":
            queryset = queryset.filter(is_staff=False, is_superuser=False)

        return queryset


# =====================================================
# ADMIN USER ACCESS UPDATE
# Updates is_staff and is_active
# =====================================================

class AdminUserAccessUpdateView(APIView):

    permission_classes = [IsAuthenticated]
    authentication_classes = [JWTAuthentication]

    def patch(self, request, pk):

        if not (
            request.user.is_superuser
            or user_has_permission(request.user, "users.roles.manage")
        ):
            return Response(
                {
                    "detail": (
                        "You do not have permission to manage user access."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        target_user = get_object_or_404(User, pk=pk)

        if target_user.pk == request.user.pk:
            return Response(
                {
                    "detail": (
                        "You cannot modify your own administration access."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        if target_user.is_superuser and not request.user.is_superuser:
            return Response(
                {
                    "detail": (
                        "Only a Super User can modify another Super User."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        updated_fields = []
        details = {}

        if "is_staff" in request.data:

            new_staff = request.data["is_staff"]

            if not isinstance(new_staff, bool):
                return Response(
                    {"detail": "is_staff must be true or false."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            target_user.is_staff = new_staff
            updated_fields.append("is_staff")
            details["is_staff"] = new_staff

        if "is_active" in request.data:

            new_active = request.data["is_active"]

            if not isinstance(new_active, bool):
                return Response(
                    {"detail": "is_active must be true or false."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            target_user.is_active = new_active
            updated_fields.append("is_active")
            details["is_active"] = new_active

        if not updated_fields:
            return Response(
                {
                    "detail": (
                        "Provide is_staff or is_active to update."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():

            target_user.save(update_fields=updated_fields)

            AccessAuditLog.objects.create(
                actor=request.user,
                target_user=target_user,
                object_type="user_access",
                object_id=str(target_user.pk),
                action="user_access_updated",
                details=details,
            )

        return Response(
            CustomerAccountListSerializer(target_user).data,
            status=status.HTTP_200_OK,
        )


# =====================================================
# SUPERUSER ACCESS UPDATE
# Only an existing Django superuser can use this endpoint
# =====================================================

class AdminUserSuperuserUpdateView(APIView):

    permission_classes = [IsAuthenticated]
    authentication_classes = [JWTAuthentication]

    def patch(self, request, pk):

        if not request.user.is_superuser:
            return Response(
                {
                    "detail": (
                        "Only a Super User can grant or revoke "
                        "Super User access."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        new_superuser_status = request.data.get("is_superuser")

        if not isinstance(new_superuser_status, bool):
            return Response(
                {"detail": "Provide is_superuser as true or false."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Prevent self-demotion.
        if (
            request.user.pk == pk
            and not new_superuser_status
        ):
            return Response(
                {
                    "detail": (
                        "You cannot revoke your own Super User access."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        with transaction.atomic():

            # Lock active superusers to protect the last-superuser check
            # against concurrent requests.
            active_superusers = list(
                User.objects.select_for_update()
                .filter(
                    is_superuser=True,
                    is_active=True,
                )
                .order_by("pk")
            )

            target_user = get_object_or_404(
                User.objects.select_for_update(),
                pk=pk,
            )

            # No unnecessary writes or audit records.
            if target_user.is_superuser == new_superuser_status:
                return Response(
                    CustomerAccountListSerializer(target_user).data,
                    status=status.HTTP_200_OK,
                )

            if not new_superuser_status:

                active_superuser_ids = {
                    user.pk for user in active_superusers
                }

                if (
                    target_user.is_active
                    and target_user.pk in active_superuser_ids
                    and len(active_superusers) <= 1
                ):
                    return Response(
                        {
                            "detail": (
                                "You cannot revoke Super User access "
                                "from the last active Super User account."
                            )
                        },
                        status=status.HTTP_400_BAD_REQUEST,
                    )

            target_user.is_superuser = new_superuser_status

            updated_fields = ["is_superuser"]

            # A superuser must also have Django staff access.
            if new_superuser_status and not target_user.is_staff:
                target_user.is_staff = True
                updated_fields.append("is_staff")

            target_user.save(update_fields=updated_fields)

            AccessAuditLog.objects.create(
                actor=request.user,
                target_user=target_user,
                object_type="user_access",
                object_id=str(target_user.pk),
                action=(
                    "superuser_access_granted"
                    if new_superuser_status
                    else "superuser_access_revoked"
                ),
                details={
                    "is_superuser": new_superuser_status,
                    "is_staff": target_user.is_staff,
                },
            )

        return Response(
            CustomerAccountListSerializer(target_user).data,
            status=status.HTTP_200_OK,
        )


# =====================================================
# E-COMMERCE CUSTOMER LIST
# Lists accounts from accounts_customer
# =====================================================

class CustomerListView(generics.ListAPIView):

    serializer_class = CustomerListSerializer
    permission_classes = [IsAuthenticated]
    authentication_classes = [JWTAuthentication]

    def get_queryset(self):

        user = self.request.user

        if not (
            user.is_superuser
            or user.is_staff
            or user_has_permission(user, "customers.view")
        ):
            raise PermissionDenied(
                "You do not have permission to view customers."
            )

        return Customer.objects.all().order_by("-date_joined")


# =====================================================
# CURRENT ADMINISTRATOR RBAC PERMISSIONS
# =====================================================

class MyPermissionsView(APIView):

    permission_classes = [IsAuthenticated]
    authentication_classes = [JWTAuthentication]

    def get(self, request):

        user = request.user

        if not isinstance(user, User):
            return Response(
                {
                    "detail": "Administrator authentication required."
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        permission_codes = get_user_permission_codes(user)

        return Response(
            {
                "is_superuser": user.is_superuser,
                "permissions": sorted(list(permission_codes)),
            },
            status=status.HTTP_200_OK,
        )


# =====================================================
# ADMIN SIGNUP
# =====================================================

class AdminSignupView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "auth"

    def post(self, request):

        serializer = AdminSignupSerializer(data=request.data)

        if not serializer.is_valid():
            return Response(
                serializer.errors,
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = serializer.save()

        return Response(
            {
                "message": (
                    "Account created successfully. "
                    "Administrator access requires approval."
                ),
                "user": {
                    "id": user.id,
                    "email": user.email,
                    "first_name": user.first_name,
                    "last_name": user.last_name,
                    "phone_number": getattr(
                        user,
                        "phone_number",
                        None,
                    ),
                    "is_staff": user.is_staff,
                    "is_superuser": user.is_superuser,
                },
            },
            status=status.HTTP_201_CREATED,
        )


# =====================================================
# GOOGLE OAUTH VERIFICATION HELPER
# =====================================================

def verify_google_id_token(credential: str) -> dict:

    if not credential:
        raise ValueError("Google credential token is required.")

    query = urllib.parse.urlencode(
        {"id_token": credential}
    )

    req = urllib.request.Request(
        f"https://oauth2.googleapis.com/tokeninfo?{query}",
        method="GET",
        headers={"Accept": "application/json"},
    )

    try:

        with urllib.request.urlopen(req, timeout=10) as resp:
            payload = json.loads(
                resp.read().decode("utf-8")
            )

    except urllib.error.HTTPError as exc:
        raise ValueError(
            "Invalid or expired Google sign-in token."
        ) from exc

    except urllib.error.URLError as exc:
        raise ValueError(
            "Unable to verify Google token with Google servers."
        ) from exc

    expected_client_id = getattr(
        settings,
        "GOOGLE_CLIENT_ID",
        "",
    ).strip()

    if (
        expected_client_id
        and payload.get("aud") != expected_client_id
    ):
        raise ValueError(
            "Google token audience does not match this application."
        )

    if str(payload.get("email_verified", "")).lower() != "true":
        raise ValueError(
            "Your Google email address is not verified."
        )

    email = str(
        payload.get("email", "")
    ).strip().lower()

    if not email:
        raise ValueError(
            "Google account did not provide an email address."
        )

    return {
        "email": email,
        "first_name": str(
            payload.get("given_name", "")
        ).strip(),
        "last_name": str(
            payload.get("family_name", "")
        ).strip(),
    }


# =====================================================
# CUSTOMER GOOGLE AUTHENTICATION
# =====================================================

class CustomerGoogleAuthView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "auth"

    def post(self, request):

        credential = str(
            request.data.get("credential", "")
        ).strip()

        try:
            google_profile = verify_google_id_token(credential)

        except ValueError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        email = google_profile["email"]

        customer = Customer.objects.filter(
            email__iexact=email
        ).first()

        is_new = False

        if customer is None:

            customer = Customer.objects.create(
                email=email,
                first_name=google_profile["first_name"],
                last_name=google_profile["last_name"],
                is_active=True,
            )

            customer.set_unusable_password()
            customer.save(update_fields=["password"])

            is_new = True

        elif not customer.is_active:

            return Response(
                {"detail": "This customer account is inactive."},
                status=status.HTTP_403_FORBIDDEN,
            )

        refresh = CustomerRefreshToken.for_customer(customer)
        access = refresh.access_token

        return Response(
            {
                "access": str(access),
                "refresh": str(refresh),
                "is_new_account": is_new,
                "customer": CustomerProfileSerializer(customer).data,
            },
            status=status.HTTP_200_OK,
        )


# =====================================================
# ADMIN GOOGLE AUTHENTICATION
# =====================================================

class AdminGoogleAuthView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "auth"

    def post(self, request):

        credential = str(
            request.data.get("credential", "")
        ).strip()

        try:
            google_profile = verify_google_id_token(credential)

        except ValueError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        email = google_profile["email"]

        user = User.objects.filter(
            email__iexact=email
        ).first()

        if user is None:

            user = User.objects.create(
                email=email,
                first_name=google_profile["first_name"],
                last_name=google_profile["last_name"],
                is_staff=False,
                is_superuser=False,
                is_active=True,
            )

            user.set_unusable_password()
            user.save(update_fields=["password"])

            return Response(
                {
                    "status": "pending_approval",
                    "detail": (
                        "Google account registered! An authorized "
                        "administrator must grant administration access "
                        "before you can sign in."
                    ),
                },
                status=status.HTTP_202_ACCEPTED,
            )

        if not user.is_active:
            return Response(
                {"detail": "This administrator account is inactive."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if not (user.is_staff or user.is_superuser):
            return Response(
                {
                    "status": "pending_approval",
                    "detail": (
                        "Your account is awaiting administrator approval."
                    ),
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        refresh = RefreshToken.for_user(user)
        access = refresh.access_token

        permission_codes = get_user_permission_codes(user)

        return Response(
            {
                "access": str(access),
                "refresh": str(refresh),
                "user": {
                    "id": user.id,
                    "email": user.email,
                    "first_name": user.first_name,
                    "last_name": user.last_name,
                    "is_staff": user.is_staff,
                    "is_superuser": user.is_superuser,
                    "permissions": sorted(list(permission_codes)),
                },
            },
            status=status.HTTP_200_OK,
        )


# =====================================================
# FORGOT PASSWORD ACCOUNT LOOKUP
# =====================================================

def _find_account_for_reset(account_type: str, email: str):

    if account_type == PasswordResetCode.AccountType.CUSTOMER:

        return Customer.objects.filter(
            email__iexact=email,
            is_active=True,
        ).first()

    return User.objects.filter(
        email__iexact=email,
        is_active=True,
    ).first()


# =====================================================
# PASSWORD RESET VERIFICATION
# =====================================================

class BasePasswordResetVerifyView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "auth"

    account_type = PasswordResetCode.AccountType.CUSTOMER

    def post(self, request):

        email = str(
            request.data.get("email", "")
        ).strip().lower()

        code = str(
            request.data.get("code", "")
        ).strip()

        if not email or not code:
            return Response(
                {
                    "detail": (
                        "Email and verification code are required."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        reset_obj = PasswordResetCode.objects.filter(
            account_type=self.account_type,
            email=email,
            is_used=False,
        ).order_by("-created_at").first()

        if not reset_obj or reset_obj.is_expired():
            return Response(
                {
                    "detail": (
                        "Verification code is invalid or has expired."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if reset_obj.attempts >= 5:
            return Response(
                {
                    "detail": (
                        "Too many failed attempts. "
                        "Please request a new code."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if reset_obj.code != code:

            reset_obj.attempts += 1
            reset_obj.save(update_fields=["attempts"])

            return Response(
                {"detail": "Incorrect verification code."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        reset_obj.is_verified = True
        reset_obj.save(update_fields=["is_verified"])

        return Response(
            {
                "detail": (
                    "Verification code confirmed. "
                    "You may now set a new password."
                )
            },
            status=status.HTTP_200_OK,
        )


# =====================================================
# PASSWORD RESET CONFIRMATION
# =====================================================

class BasePasswordResetConfirmView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "auth"

    account_type = PasswordResetCode.AccountType.CUSTOMER

    def post(self, request):

        email = str(
            request.data.get("email", "")
        ).strip().lower()

        code = str(
            request.data.get("code", "")
        ).strip()

        new_password = request.data.get("new_password", "")
        new_password_confirm = request.data.get(
            "new_password_confirm",
            "",
        )

        if not email or not code or not new_password:
            return Response(
                {
                    "detail": (
                        "Email, verification code, and new password "
                        "are required."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if new_password != new_password_confirm:
            return Response(
                {"detail": "Passwords do not match."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():

            reset_obj = (
                PasswordResetCode.objects.select_for_update()
                .filter(
                    account_type=self.account_type,
                    email=email,
                    is_used=False,
                )
                .order_by("-created_at")
                .first()
            )

            if (
                not reset_obj
                or reset_obj.is_expired()
                or reset_obj.attempts >= 5
                or reset_obj.code != code
                or not reset_obj.is_verified
            ):
                return Response(
                    {
                        "detail": (
                            "Verification code is invalid, "
                            "unverified, or has expired."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            account = _find_account_for_reset(
                self.account_type,
                email,
            )

            if not account:
                return Response(
                    {"detail": "Account not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            try:
                validate_password(new_password, account)

            except DjangoValidationError as exc:
                return Response(
                    {"detail": " ".join(exc.messages)},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            account.set_password(new_password)
            account.save(update_fields=["password"])

            reset_obj.is_used = True
            reset_obj.save(update_fields=["is_used"])

        return Response(
            {
                "detail": (
                    "Password has been reset successfully. "
                    "You can now sign in."
                )
            },
            status=status.HTTP_200_OK,
        )


# =====================================================
# PASSWORD RESET REQUEST
# =====================================================

class BasePasswordResetRequestView(APIView):

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "auth"

    account_type = PasswordResetCode.AccountType.CUSTOMER

    def post(self, request):

        email = str(
            request.data.get("email", "")
        ).strip().lower()

        if not email:
            return Response(
                {"detail": "Email address is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        account = _find_account_for_reset(
            self.account_type,
            email,
        )

        if not account:
            return Response(
                {
                    "detail": (
                        "No active account found with that email address."
                    )
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        # Invalidate previous unused verification codes.
        PasswordResetCode.objects.filter(
            account_type=self.account_type,
            email=email,
            is_used=False,
        ).update(is_used=True)

        # Generate a six-digit verification code.
        code = f"{secrets.randbelow(900000) + 100000}"

        reset_obj = PasswordResetCode.objects.create(
            account_type=self.account_type,
            email=email,
            code=code,
            expires_at=timezone.now() + timedelta(minutes=15),
        )

        portal_label = (
            "Customer Account"
            if self.account_type == PasswordResetCode.AccountType.CUSTOMER
            else "Administrator Portal"
        )

        subject = (
            f"Awards Central {portal_label} - Password Reset Code"
        )

        message = (
            f"Hello,\n\n"
            f"We received a request to reset your "
            f"Awards Central {portal_label} password.\n\n"
            f"Your verification code is:\n\n"
            f"{code}\n\n"
            f"This code expires in 15 minutes.\n\n"
            f"If you did not request a password reset, "
            f"you can safely ignore this email.\n\n"
            f"Regards,\n"
            f"Awards Central"
        )

        try:

            sent_count = send_mail(
                subject=subject,
                message=message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[email],
                fail_silently=False,
            )

            if sent_count != 1:
                raise RuntimeError(
                    "Email was not accepted for delivery."
                )

        except Exception:

            reset_obj.delete()

            return Response(
                {
                    "detail": (
                        "Unable to send the verification email. "
                        "Please try again later."
                    )
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {
                "detail": (
                    "A 6-digit verification code has been sent "
                    "to your email."
                )
            },
            status=status.HTTP_200_OK,
        )


# =====================================================
# CUSTOMER PASSWORD RESET ENDPOINTS
# =====================================================

class CustomerPasswordResetRequestView(BasePasswordResetRequestView):
    account_type = PasswordResetCode.AccountType.CUSTOMER


class CustomerPasswordResetVerifyView(BasePasswordResetVerifyView):
    account_type = PasswordResetCode.AccountType.CUSTOMER


class CustomerPasswordResetConfirmView(BasePasswordResetConfirmView):
    account_type = PasswordResetCode.AccountType.CUSTOMER


# =====================================================
# ADMIN PASSWORD RESET ENDPOINTS
# =====================================================

class AdminPasswordResetRequestView(BasePasswordResetRequestView):
    account_type = PasswordResetCode.AccountType.ADMIN


class AdminPasswordResetVerifyView(BasePasswordResetVerifyView):
    account_type = PasswordResetCode.AccountType.ADMIN


class AdminPasswordResetConfirmView(BasePasswordResetConfirmView):
    account_type = PasswordResetCode.AccountType.ADMIN
