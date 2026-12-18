
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError

from rest_framework import serializers

from .models import Customer


User = get_user_model()


# =====================================================
# CUSTOMER REGISTRATION
# =====================================================

class RegisterSerializer(serializers.ModelSerializer):

    password = serializers.CharField(
        write_only=True,
        min_length=8,
        trim_whitespace=False
    )

    password_confirm = serializers.CharField(
        write_only=True,
        required=False,
        trim_whitespace=False
    )

    class Meta:
        model = Customer

        fields = [
            "id",
            "email",
            "password",
            "password_confirm",
            "first_name",
            "last_name",
            "phone_number",
            "street_address",
            "barangay",
            "city",
            "province",
            "postal_code",
            "country",
        ]

        read_only_fields = ["id"]

        extra_kwargs = {
            "phone_number": {
                "required": False,
                "allow_blank": True,
                "allow_null": True,
            },
            "street_address": {"required": False},
            "barangay": {"required": False},
            "city": {"required": False},
            "province": {"required": False},
            "postal_code": {"required": False},
            "country": {"required": False},
        }

    def to_internal_value(self, data):

        data = data.copy()

        if "contact_number" in data and "phone_number" not in data:
            data["phone_number"] = data.pop("contact_number")

        if "confirm_password" in data and "password_confirm" not in data:
            data["password_confirm"] = data.pop("confirm_password")

        if "address" in data and "street_address" not in data:
            data["street_address"] = data.pop("address")

        return super().to_internal_value(data)

    def validate_email(self, value):

        email = value.strip().lower()

        if Customer.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError(
                "An account with this email already exists."
            )

        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError(
                "An account with this email already exists."
            )

        return email

    def validate(self, attrs):

        password = attrs.get("password")
        password_confirm = attrs.get("password_confirm")

        if not password_confirm:
            raise serializers.ValidationError({
                "password_confirm": "Please confirm your password."
            })

        if password != password_confirm:
            raise serializers.ValidationError({
                "password_confirm": "Passwords do not match."
            })

        try:
            validate_password(password)
        except DjangoValidationError as error:
            raise serializers.ValidationError({
                "password": error.messages
            })

        return attrs

    def create(self, validated_data):

        validated_data.pop("password_confirm", None)

        password = validated_data.pop("password")

        return Customer.objects.create_user(
            password=password,
            is_active=True,
            **validated_data
        )


# =====================================================
# CUSTOMER PROFILE
# =====================================================

class CustomerProfileSerializer(serializers.ModelSerializer):

    class Meta:
        model = Customer

        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "phone_number",
            "street_address",
            "barangay",
            "city",
            "province",
            "postal_code",
            "country",
        ]

        read_only_fields = [
            "id",
            "email",
        ]

    def to_internal_value(self, data):

        data = data.copy()

        if "contact_number" in data and "phone_number" not in data:
            data["phone_number"] = data.pop("contact_number")

        if "address" in data and "street_address" not in data:
            data["street_address"] = data.pop("address")

        return super().to_internal_value(data)


# =====================================================
# ADMIN PROFILE LIST
# =====================================================

class CustomerAccountListSerializer(serializers.ModelSerializer):

    class Meta:
        model = User

        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "phone_number",
            "street_address",
            "barangay",
            "city",
            "province",
            "postal_code",
            "country",
            "is_active",
            "is_staff",
            "is_superuser",
            "date_joined",
        ]

        read_only_fields = fields


# =====================================================
# E-COMMERCE CUSTOMER LIST
# =====================================================

class CustomerListSerializer(serializers.ModelSerializer):

    class Meta:
        model = Customer

        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "phone_number",
            "street_address",
            "barangay",
            "city",
            "province",
            "postal_code",
            "country",
            "is_active",
            "date_joined",
        ]

        read_only_fields = fields


# =====================================================
# CUSTOMER LOGIN
# =====================================================

class CustomerLoginSerializer(serializers.Serializer):

    email = serializers.EmailField()

    password = serializers.CharField(
        write_only=True,
        trim_whitespace=False
    )

    def validate(self, attrs):

        email = attrs["email"].strip().lower()
        password = attrs["password"]

        try:
            customer = Customer.objects.get(
                email__iexact=email
            )
        except Customer.DoesNotExist:
            raise serializers.ValidationError({
                "detail": "Invalid email or password."
            })

        if not customer.check_password(password):
            raise serializers.ValidationError({
                "detail": "Invalid email or password."
            })

        if not customer.is_active:
            raise serializers.ValidationError({
                "detail": "Your customer account is inactive."
            })

        attrs["customer"] = customer

        return attrs


# =====================================================
# CUSTOMER PASSWORD CHANGE
# =====================================================

class ChangePasswordSerializer(serializers.Serializer):

    current_password = serializers.CharField(
        write_only=True,
        trim_whitespace=False
    )

    new_password = serializers.CharField(
        write_only=True,
        min_length=8,
        trim_whitespace=False
    )

    def validate(self, attrs):

        customer = self.context["request"].user

        if not customer.check_password(
            attrs["current_password"]
        ):
            raise serializers.ValidationError({
                "current_password": "Your current password is incorrect."
            })

        try:
            validate_password(
                attrs["new_password"],
                customer
            )
        except DjangoValidationError as error:
            raise serializers.ValidationError({
                "new_password": error.messages
            })

        return attrs

# =====================================================
# ADMIN LOGIN
# Authenticates exclusively against accounts_user
# =====================================================

class AdminLoginSerializer(serializers.Serializer):

    email = serializers.EmailField()

    password = serializers.CharField(
        write_only=True,
        trim_whitespace=False
    )

    def validate(self, attrs):

        email = attrs["email"].strip().lower()
        password = attrs["password"]

        try:
            admin = User.objects.get(
                email__iexact=email
            )
        except User.DoesNotExist:
            raise serializers.ValidationError({
                "detail": "Invalid email or password."
            })

        if not admin.check_password(password):
            raise serializers.ValidationError({
                "detail": "Invalid email or password."
            })

        if not admin.is_active:
            raise serializers.ValidationError({
                "detail": "This administrator account is inactive."
            })

        # Prevent customer or ordinary non-admin accounts
        # from using the administrator login endpoint.
        if not (admin.is_staff or admin.is_superuser):
            raise serializers.ValidationError({
                "detail": "Administrator access is required."
            })

        attrs["admin"] = admin

        return attrs
class AdminSignupSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(
        write_only=True,
        min_length=8
    )
    password_confirm = serializers.CharField(write_only=True)

    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)

    phone_number = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=30
    )

    def validate_email(self, value):
        email = value.strip().lower()

        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError(
                "An account with this email already exists."
            )

        return email

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError({
                "password_confirm": "Passwords do not match."
            })

        return attrs

    def create(self, validated_data):
        validated_data.pop("password_confirm")

        password = validated_data.pop("password")

        # Create an INTERNAL USER account.
        # This writes to accounts_user, not accounts_customer.
        user = User.objects.create_user(
            email=validated_data["email"],
            password=password,
            first_name=validated_data["first_name"],
            last_name=validated_data["last_name"],
            phone_number=validated_data.get("phone_number", ""),
            is_staff=False,
            is_superuser=False,
            is_active=True,
        )

        return user