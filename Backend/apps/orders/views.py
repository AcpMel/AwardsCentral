
import json
import os
import uuid
from decimal import Decimal
from html import escape
from urllib.parse import urlencode
from urllib.request import Request as URLRequest, urlopen
from urllib.error import URLError, HTTPError

from django.conf import settings
from django.db import transaction
from django.db.models import Count, DecimalField, Max, Q, Sum, Value
from django.db.models.functions import Coalesce
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.authentication import JWTAuthentication

from apps.accounts.customer_authentication import CustomerJWTAuthentication
from apps.accounts.models import Customer
from apps.accounts.rbac_permissions import user_has_permission
from apps.accounts.audit import log_admin_action
from apps.customizations.models import ProductCustomization

from .hitpay import (
    HitPayError,
    create_hitpay_payment_request,
    get_hitpay_payment_request,
    is_hitpay_configured,
    mark_payment_completed,
    mark_payment_failed,
    verify_hitpay_webhook_signature,
)
from .models import (
    Artist,
    ArtistAppointment,
    Order,
    OrderAttachment,
    OrderItem,
    Payment,
)
from .receipt_email import ensure_order_receipt
from .serializers import (
    AdminAssignArtistSerializer,
    AdminCustomerSerializer,
    AdminOrderStatusSerializer,
    AdminOrderValidateSerializer,
    ArtistAppointmentSerializer,
    ArtistSerializer,
    CheckoutSerializer,
    OrderItemSerializer,
    OrderSerializer,
)


# =====================================================
# RECEIPT PDF HELPER
# =====================================================

def _build_order_receipt_pdf_html(order, payment):
    """
    Build the HTML document used to generate the order receipt PDF.

    This is a standalone PDF layout. It does not modify the existing
    receipt email template.
    """

    def safe(value):
        return escape(str(value or ""))

    currency = safe(order.currency or "PHP")
    receipt_number = safe(order.receipt_number or order.order_number)

    customer_name = safe(order.customer_name)
    customer_email = safe(order.customer_email)
    customer_phone = safe(order.customer_phone)
    shipping_address = safe(order.shipping_address)

    order_number = safe(order.order_number)
    payment_reference = safe(payment.reference_number)
    payment_method = safe(
        getattr(payment, "payment_method", "") or "HitPay"
    )

    order_date = (
        order.created_at.strftime("%B %d, %Y")
        if order.created_at
        else "-"
    )

    paid_date = (
        order.paid_at.strftime("%B %d, %Y %I:%M %p")
        if order.paid_at
        else "-"
    )

    items_html = ""

    for item in order.items.all():
        product_name = safe(item.product_name)
        quantity = item.quantity
        unit_price = Decimal(str(item.unit_price or 0))
        line_total = Decimal(str(item.line_total or 0))

        items_html += f"""
            <tr>
                <td>{product_name}</td>
                <td class="center">{quantity}</td>
                <td class="right">{currency} {unit_price:,.2f}</td>
                <td class="right">{currency} {line_total:,.2f}</td>
            </tr>
        """

    subtotal = Decimal(str(order.subtotal or 0))
    total_amount = Decimal(str(order.total_amount or 0))

    return f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <title>Receipt - {receipt_number}</title>

        <style>
            @page {{
                size: A4;
                margin: 18mm;
            }}

            * {{
                box-sizing: border-box;
            }}

            body {{
                font-family: Arial, Helvetica, sans-serif;
                color: #222;
                font-size: 12px;
                line-height: 1.5;
                margin: 0;
            }}

            .header {{
                border-bottom: 3px solid #c6a15b;
                padding-bottom: 18px;
                margin-bottom: 25px;
            }}

            .business-name {{
                font-size: 25px;
                font-weight: bold;
                letter-spacing: 2px;
                color: #111;
                margin-bottom: 4px;
            }}

            .business-subtitle {{
                color: #777;
                font-size: 10px;
                letter-spacing: 2px;
            }}

            .receipt-title {{
                text-align: right;
                font-size: 23px;
                font-weight: bold;
                letter-spacing: 2px;
                color: #111;
            }}

            .receipt-number {{
                text-align: right;
                color: #777;
                font-size: 11px;
            }}

            .header-table {{
                width: 100%;
            }}

            .header-table td {{
                vertical-align: top;
            }}

            .section {{
                margin-bottom: 22px;
            }}

            .section-title {{
                font-size: 11px;
                font-weight: bold;
                letter-spacing: 1px;
                color: #a17a34;
                text-transform: uppercase;
                border-bottom: 1px solid #ddd;
                padding-bottom: 7px;
                margin-bottom: 10px;
            }}

            .details-table {{
                width: 100%;
                border-collapse: collapse;
            }}

            .details-table td {{
                padding: 4px 0;
                vertical-align: top;
            }}

            .details-label {{
                width: 125px;
                color: #777;
            }}

            .items-table {{
                width: 100%;
                border-collapse: collapse;
                margin-top: 12px;
            }}

            .items-table th {{
                background: #111;
                color: #fff;
                padding: 11px 8px;
                text-align: left;
                font-size: 10px;
                letter-spacing: .5px;
            }}

            .items-table td {{
                padding: 11px 8px;
                border-bottom: 1px solid #e5e5e5;
                vertical-align: top;
            }}

            .center {{
                text-align: center;
            }}

            .right {{
                text-align: right;
            }}

            .totals {{
                width: 260px;
                margin-left: auto;
                margin-top: 18px;
                border-collapse: collapse;
            }}

            .totals td {{
                padding: 7px 5px;
            }}

            .grand-total td {{
                border-top: 2px solid #c6a15b;
                font-weight: bold;
                font-size: 15px;
                padding-top: 12px;
            }}

            .paid-label {{
                display: inline-block;
                color: #276749;
                background: #e6f4ea;
                padding: 5px 12px;
                border-radius: 3px;
                font-weight: bold;
                font-size: 10px;
            }}

            .notes {{
                background: #f8f7f4;
                padding: 13px;
                border-left: 3px solid #c6a15b;
                margin-top: 20px;
                white-space: pre-wrap;
            }}

            .footer {{
                border-top: 1px solid #ddd;
                margin-top: 35px;
                padding-top: 15px;
                text-align: center;
                color: #888;
                font-size: 10px;
            }}

            .disclaimer {{
                margin-top: 10px;
                color: #999;
                font-size: 9px;
            }}
        </style>
    </head>

    <body>

        <div class="header">
            <table class="header-table">
                <tr>
                    <td width="55%">
                        <div class="business-name">
                            AWARDS CENTRAL
                        </div>
                        <div class="business-subtitle">
                            AWARDS CENTRAL PHILIPPINES
                        </div>
                    </td>

                    <td width="45%">
                        <div class="receipt-title">OFFICIAL RECEIPT</div>
                        <div class="receipt-number">
                            Receipt No: {receipt_number}
                        </div>
                    </td>
                </tr>
            </table>
        </div>

        <div class="section">
            <div class="section-title">Customer Information</div>

            <table class="details-table">
                <tr>
                    <td class="details-label">Customer Name</td>
                    <td>{customer_name}</td>
                </tr>

                <tr>
                    <td class="details-label">Email Address</td>
                    <td>{customer_email}</td>
                </tr>

                <tr>
                    <td class="details-label">Contact Number</td>
                    <td>{customer_phone}</td>
                </tr>

                <tr>
                    <td class="details-label">Delivery Address</td>
                    <td>{shipping_address}</td>
                </tr>
            </table>
        </div>

        <div class="section">
            <div class="section-title">Receipt Information</div>

            <table class="details-table">
                <tr>
                    <td class="details-label">Order Number</td>
                    <td>{order_number}</td>
                </tr>

                <tr>
                    <td class="details-label">Order Date</td>
                    <td>{order_date}</td>
                </tr>

                <tr>
                    <td class="details-label">Payment Date</td>
                    <td>{paid_date}</td>
                </tr>

                <tr>
                    <td class="details-label">Payment Reference</td>
                    <td>{payment_reference}</td>
                </tr>

                <tr>
                    <td class="details-label">Payment Method</td>
                    <td>{payment_method}</td>
                </tr>

                <tr>
                    <td class="details-label">Payment Status</td>
                    <td><span class="paid-label">PAID</span></td>
                </tr>
            </table>
        </div>

        <div class="section">
            <div class="section-title">Order Details</div>

            <table class="items-table">
                <thead>
                    <tr>
                        <th width="45%">DESCRIPTION</th>
                        <th width="12%" class="center">QTY</th>
                        <th width="21%" class="right">UNIT PRICE</th>
                        <th width="22%" class="right">AMOUNT</th>
                    </tr>
                </thead>

                <tbody>
                    {items_html}
                </tbody>
            </table>

            <table class="totals">
                <tr>
                    <td>Subtotal</td>
                    <td class="right">{currency} {subtotal:,.2f}</td>
                </tr>

                <tr class="grand-total">
                    <td>TOTAL PAID</td>
                    <td class="right">{currency} {total_amount:,.2f}</td>
                </tr>
            </table>
        </div>

        <div class="section">
            <div class="section-title">Additional Notes</div>

            <div class="notes">
                {safe(order.order_notes or "No additional notes.")}
            </div>
        </div>

        <div class="footer">
            <strong>Thank you for choosing Awards Central!</strong>

            <div class="disclaimer">
                This document serves as an electronic payment receipt
                for the transaction indicated above.
            </div>
        </div>

    </body>
    </html>
    """


# =====================================================
# RBAC PERMISSION
# =====================================================

class AnyOrderRBACPermission(BasePermission):
    """
    Checks RBAC permissions where an action may accept one of several codes.
    """

    message = "You do not have permission to perform this action."

    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        if user.is_superuser:
            return True

        action_name = getattr(view, "action", None)
        action_map = getattr(view, "rbac_action_any_permissions", {})
        required_codes = action_map.get(action_name, [])

        return any(
            user_has_permission(user, code)
            for code in required_codes
        )


# =====================================================
# COMMON HELPERS
# =====================================================

def _build_customer_address(customer) -> str:
    parts = [
        customer.street_address,
        customer.barangay,
        customer.city,
        customer.province,
        customer.postal_code,
        customer.country,
    ]

    return ", ".join(
        part.strip()
        for part in parts
        if part and part.strip()
    )


def _verify_checkout_turnstile(token: str, remote_ip: str = "") -> tuple[bool, str]:
    """
    Verify a single-use Cloudflare Turnstile token before initiating payment.
    Quotation-only submissions intentionally do not call this function because
    they do not create a payment request.
    """
    secret_key = (
        getattr(settings, "TURNSTILE_SECRET_KEY", "")
        or os.getenv("TURNSTILE_SECRET_KEY", "")
    )
    secret_key = secret_key.strip()

    if not secret_key:
        return False, "Checkout security verification is not configured on the server."

    if not token or not token.strip():
        return False, "Please complete the security verification before proceeding to payment."

    payload = {
        "secret": secret_key,
        "response": token.strip(),
    }
    if remote_ip:
        payload["remoteip"] = remote_ip

    request_data = urlencode(payload).encode("utf-8")
    verification_request = URLRequest(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        data=request_data,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )

    try:
        with urlopen(verification_request, timeout=10) as response:
            verification = json.loads(response.read().decode("utf-8"))
    except (HTTPError, URLError, TimeoutError, ValueError, OSError):
        return False, "Unable to verify the security challenge. Please try again."

    if not verification.get("success"):
        return False, "Security verification failed. Please complete the challenge again."

    expected_hostname = (
        getattr(settings, "TURNSTILE_EXPECTED_HOSTNAME", "")
        or os.getenv("TURNSTILE_EXPECTED_HOSTNAME", "")
        or ""
    ).strip().lower()
    actual_hostname = str(verification.get("hostname") or "").strip().lower()

    if expected_hostname and actual_hostname != expected_hostname:
        return False, "Security verification failed for this website."

    actual_action = str(verification.get("action") or "").strip()
    if actual_action and actual_action != "checkout_payment":
        return False, "Security verification action is invalid."

    return True, ""


def _initiate_payment_for_order(order: Order, request=None) -> tuple[Payment, str]:
    """
    Create a Payment record and initiate HitPay checkout.
    """

    reference_number = f"{order.order_number}-{uuid.uuid4().hex[:4].upper()}"

    relative_return_path = (
        f"/checkout/hitpay-return"
        f"?order_number={order.order_number}&reference={reference_number}"
    )

    frontend_origin = settings.FRONTEND_URL

    if request is not None:
        req_origin = (
            request.headers.get("Origin") or ""
        ).strip().rstrip("/")

        if req_origin.startswith(("http://", "https://")):
            frontend_origin = req_origin

    redirect_url = f"{frontend_origin}{relative_return_path}"
    webhook_url = f"{settings.BACKEND_URL}/api/orders/hitpay/webhook/"

    payment = Payment.objects.create(
        order=order,
        provider="hitpay",
        reference_number=reference_number,
        amount=order.total_amount,
        currency=order.currency,
        status=Payment.Status.PENDING,
    )

    if is_hitpay_configured():
        try:
            req_payload, resp_data = create_hitpay_payment_request(
                order=order,
                reference_number=reference_number,
                redirect_url=redirect_url,
                webhook_url=webhook_url,
            )

            payment.hitpay_payment_request_id = resp_data.get("id")
            payment.checkout_url = resp_data.get("url", "")
            payment.raw_request = req_payload
            payment.raw_response = resp_data

            payment.save(
                update_fields=[
                    "hitpay_payment_request_id",
                    "checkout_url",
                    "raw_request",
                    "raw_response",
                    "updated_at",
                ]
            )

            return payment, "hitpay"

        except HitPayError:
            if not getattr(
                settings,
                "HITPAY_SIMULATE_WHEN_UNCONFIGURED",
                True,
            ):
                raise

    if getattr(settings, "HITPAY_SIMULATE_WHEN_UNCONFIGURED", True):
        sim_url = f"{relative_return_path}&simulated=true"

        payment.is_simulated = True
        payment.checkout_url = sim_url
        payment.raw_request = {
            "amount": f"{order.total_amount:.2f}",
            "currency": order.currency,
            "reference_number": reference_number,
            "redirect_url": redirect_url,
            "webhook": webhook_url,
        }

        payment.save(
            update_fields=[
                "is_simulated",
                "checkout_url",
                "raw_request",
                "updated_at",
            ]
        )

        return payment, "simulated"

    raise HitPayError(
        "HitPay API credentials are not configured on the server."
    )


# =====================================================
# CUSTOMER CHECKOUT & HITPAY PAYMENT
# =====================================================


class CheckoutCreateView(APIView):
    authentication_classes = [CustomerJWTAuthentication]
    permission_classes = [IsAuthenticated]
    throttle_scope = "checkout"

    MAX_ATTACHMENT_COUNT = 3
    MAX_ATTACHMENT_SIZE_BYTES = 5 * 1024 * 1024

    def post(self, request):
        # -------------------------------------------------
        # NORMALIZE REQUEST DATA
        # -------------------------------------------------
        # Multipart requests use QueryDict. Convert to a normal
        # dictionary before parsing JSON fields.
        if hasattr(request.data, "dict"):
            raw_data = request.data.dict()
        else:
            raw_data = dict(request.data)

        raw_items = raw_data.get("items")
        if isinstance(raw_items, str):
            try:
                parsed_items = json.loads(raw_items)
            except (TypeError, ValueError):
                return Response(
                    {"detail": "Invalid items JSON format."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not isinstance(parsed_items, list):
                return Response(
                    {"detail": "The items field must contain a JSON array."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            raw_data["items"] = parsed_items

        # -------------------------------------------------
        # GET AND VALIDATE ATTACHMENTS
        # -------------------------------------------------
        namelist_files = request.FILES.getlist("namelist_files")
        logo_files = request.FILES.getlist("logo_files")

        all_files = [
            (OrderAttachment.AttachmentType.NAMELIST, uploaded_file)
            for uploaded_file in namelist_files
        ] + [
            (OrderAttachment.AttachmentType.LOGO, uploaded_file)
            for uploaded_file in logo_files
        ]

        if len(all_files) > self.MAX_ATTACHMENT_COUNT:
            return Response(
                {
                    "detail": (
                        f"You can upload a maximum of {self.MAX_ATTACHMENT_COUNT} "
                        "files total (namelist and logo)."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        for _, uploaded_file in all_files:
            if uploaded_file.size > self.MAX_ATTACHMENT_SIZE_BYTES:
                return Response(
                    {
                        "detail": (
                            f"File '{uploaded_file.name}' exceeds "
                            "the 5 MB maximum file size."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

        # -------------------------------------------------
        # VALIDATE CHECKOUT DATA
        # -------------------------------------------------
        serializer = CheckoutSerializer(data=raw_data)
        serializer.is_valid(raise_exception=True)

        data = serializer.validated_data
        customer = request.user
        save_as_quotation = data.get("save_as_quotation", False)

        idempotency_key = (
            data.get("idempotency_key")
            or request.headers.get("Idempotency-Key")
            or ""
        ).strip() or None

        # -------------------------------------------------
        # IDEMPOTENCY CHECK
        # -------------------------------------------------
        # Return an already-created order instead of creating
        # a duplicate if the browser retries the same request.
        if idempotency_key:
            existing_order = (
                Order.objects.filter(
                    customer=customer,
                    idempotency_key=idempotency_key,
                )
                .prefetch_related("items", "payments")
                .first()
            )

            if existing_order:
                existing_payment = (
                    existing_order.payments.order_by("-created_at").first()
                )
                return Response(
                    {
                        "order": OrderSerializer(
                            existing_order,
                            context={"request": request},
                        ).data,
                        "payment_url": (
                            existing_payment.checkout_url
                            if existing_payment else ""
                        ),
                        "reference_number": (
                            existing_payment.reference_number
                            if existing_payment else ""
                        ),
                        "mode": (
                            "quotation"
                            if existing_order.is_quotation and not existing_payment
                            else (
                                "simulated"
                                if existing_payment and existing_payment.is_simulated
                                else "hitpay"
                            )
                        ),
                    },
                    status=status.HTTP_200_OK,
                )

        # -------------------------------------------------
        # TURNSTILE VERIFICATION
        # -------------------------------------------------
        # Saving a quotation does not initiate payment and does
        # not require the payment Turnstile challenge.
        if not save_as_quotation:
            turnstile_token = str(
                raw_data.get("turnstile_token") or ""
            ).strip()
            remote_ip = (
                request.META.get("HTTP_CF_CONNECTING_IP")
                or request.META.get("REMOTE_ADDR")
                or ""
            )
            verified, verification_error = _verify_checkout_turnstile(
                turnstile_token,
                remote_ip,
            )
            if not verified:
                return Response(
                    {"detail": verification_error},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        # -------------------------------------------------
        # CALCULATE ORDER TOTAL
        # -------------------------------------------------
        resolved_items = data["items"]
        subtotal = sum(
            item["line_total"]
            for item in resolved_items
        )

        # -------------------------------------------------
        # CUSTOMER INFORMATION
        # -------------------------------------------------
        default_name = (
            f"{customer.first_name} {customer.last_name}".strip()
            or customer.email
        )
        customer_name = data.get("customer_name") or default_name
        customer_email = data.get("customer_email") or customer.email
        customer_phone = (
            data.get("customer_phone")
            or (customer.phone_number or "")
        )
        shipping_address = (
            data.get("shipping_address")
            or _build_customer_address(customer)
        )

        # -------------------------------------------------
        # CREATE ORDER, ITEMS, AND ATTACHMENTS
        # -------------------------------------------------
        try:
            with transaction.atomic():
                order = Order.objects.create(
                    customer=customer,
                    idempotency_key=idempotency_key,
                    status=Order.OrderStatus.PENDING_PAYMENT,
                    payment_status=Order.PaymentStatus.PENDING,
                    is_quotation=save_as_quotation,
                    validation_status=Order.ValidationStatus.PENDING,
                    preferred_deadline=data["preferred_deadline"],
                    order_notes=data.get("order_notes", ""),
                    currency="PHP",
                    subtotal=subtotal,
                    total_amount=subtotal,
                    customer_name=customer_name,
                    customer_email=customer_email,
                    customer_phone=customer_phone,
                    shipping_address=shipping_address,
                )

                for entry in resolved_items:
                    product = entry["product"]
                    OrderItem.objects.create(
                        order=order,
                        product=product,
                        product_name=product.product_name,
                        unit_price=entry["unit_price"],
                        quantity=entry["quantity"],
                        line_total=entry["line_total"],
                        is_customizable=bool(
                            product.is_customizable or product.product_glb
                        ),
                    )

                for attachment_type, uploaded_file in all_files:
                    OrderAttachment.objects.create(
                        order=order,
                        attachment_type=attachment_type,
                        file=uploaded_file,
                        original_name=uploaded_file.name[:255],
                        file_size=int(uploaded_file.size or 0),
                    )

                # A quotation is saved as an unpaid order only.
                # HitPay is initiated later through retry-payment.
                if not save_as_quotation:
                    payment, mode = _initiate_payment_for_order(
                        order,
                        request=request,
                    )
                else:
                    payment = None
                    mode = "quotation"

        except HitPayError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response(
            {
                "order": OrderSerializer(
                    order,
                    context={"request": request},
                ).data,
                "payment_url": payment.checkout_url if payment else "",
                "reference_number": payment.reference_number if payment else "",
                "mode": mode,
            },
            status=status.HTTP_201_CREATED,
        )


class HitPayVerifyView(APIView):
    authentication_classes = [CustomerJWTAuthentication]
    permission_classes = [IsAuthenticated]
    throttle_scope = "payment_verify"

    def post(self, request):
        order_number = request.data.get("order_number", "").strip()
        reference_number = request.data.get("reference_number", "").strip()
        sim_action = request.data.get("action", "").strip().lower()

        if not order_number:
            return Response(
                {"detail": "order_number is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        order = get_object_or_404(
            Order.objects.prefetch_related(
                "items",
                "payments",
                "appointments",
            ),
            order_number=order_number,
            customer=request.user,
        )

        payment = None

        if reference_number:
            payment = order.payments.filter(
                reference_number=reference_number
            ).first()

        if not payment:
            payment = (
                order.payments
                .order_by("-created_at")
                .first()
            )

        if not payment:
            return Response(
                {"detail": "No payment record found for this order."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if order.payment_status == Order.PaymentStatus.COMPLETED:
            return Response(
                {
                    "order": OrderSerializer(
                        order,
                        context={"request": request},
                    ).data,
                    "simulated_pending": False,
                }
            )

        if payment.is_simulated:
            if sim_action == "complete":
                order = mark_payment_completed(
                    payment=payment,
                    payment_method="direct_proceed",
                    hitpay_payment_id=(
                        f"PROCEED-{payment.reference_number}"
                    ),
                    payload={
                        "simulated": True,
                        "status": "completed",
                    },
                )

            elif sim_action == "fail":
                order = mark_payment_failed(
                    payment=payment,
                    status_value=Payment.Status.FAILED,
                    payload={
                        "simulated": True,
                        "status": "failed",
                    },
                )

            else:
                return Response(
                    {
                        "order": OrderSerializer(
                            order,
                            context={"request": request},
                        ).data,
                        "simulated_pending": True,
                    }
                )

        elif payment.hitpay_payment_request_id and is_hitpay_configured():
            try:
                hp_data = get_hitpay_payment_request(
                    payment.hitpay_payment_request_id
                )
            except HitPayError as exc:
                return Response(
                    {"detail": str(exc)},
                    status=status.HTTP_502_BAD_GATEWAY,
                )

            hp_status = str(
                hp_data.get("status", "")
            ).lower()

            if hp_status == "completed":
                payments_list = hp_data.get("payments") or []
                first_pmt = (
                    payments_list[0]
                    if payments_list else {}
                )

                order = mark_payment_completed(
                    payment=payment,
                    payment_method=str(
                        first_pmt.get("payment_type", "")
                    ),
                    hitpay_payment_id=str(
                        first_pmt.get("id", "")
                    ),
                    payload=hp_data,
                )

            elif hp_status in ("failed", "expired"):
                order = mark_payment_failed(
                    payment=payment,
                    status_value=(
                        Payment.Status.EXPIRED
                        if hp_status == "expired"
                        else Payment.Status.FAILED
                    ),
                    payload=hp_data,
                )

        order.refresh_from_db()

        return Response(
            {
                "order": OrderSerializer(
                    order,
                    context={"request": request},
                ).data,
                "simulated_pending": False,
            }
        )


class HitPayWebhookView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "webhook"

    def post(self, request):
        raw_body = request.body

        signature = (
            request.headers.get("Hitpay-Signature")
            or request.META.get("HTTP_HITPAY_SIGNATURE", "")
        )

        content_type = (request.content_type or "").lower()
        payload = {}
        form_data = None

        if "application/json" in content_type:
            try:
                payload = json.loads(
                    raw_body.decode("utf-8") or "{}"
                )
            except json.JSONDecodeError:
                return Response(
                    {"detail": "Invalid JSON payload."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            form_data = request.POST.dict()
            payload = form_data

        if not verify_hitpay_webhook_signature(
            raw_body=raw_body,
            signature_header=signature,
            form_data=form_data,
        ):
            return Response(
                {"detail": "Invalid HitPay webhook signature."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        payment_request_id = str(
            payload.get("payment_request_id")
            or payload.get("id")
            or ""
        ).strip()

        reference_number = str(
            payload.get("reference_number") or ""
        ).strip()

        payment = None

        if payment_request_id:
            payment = Payment.objects.filter(
                hitpay_payment_request_id=payment_request_id
            ).first()

        if not payment and reference_number:
            payment = (
                Payment.objects.filter(
                    reference_number=reference_number
                )
                .order_by("-created_at")
                .first()
            )

        if not payment:
            return Response(
                {"detail": "Payment record not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        hp_status = str(
            payload.get("status", "")
        ).lower()

        event_type = str(
            request.headers.get("Hitpay-Event-Type", "")
        ).lower()

        if hp_status == "completed" or event_type == "completed":
            payments_list = payload.get("payments") or []

            first_pmt = (
                payments_list[0]
                if isinstance(payments_list, list) and payments_list
                else {}
            )

            payment_method = str(
                first_pmt.get("payment_type")
                or payload.get("payment_type")
                or ""
            )

            hitpay_payment_id = str(
                first_pmt.get("id")
                or payload.get("payment_id")
                or ""
            )

            mark_payment_completed(
                payment=payment,
                payment_method=payment_method,
                hitpay_payment_id=hitpay_payment_id,
                payload=payload,
            )

        elif hp_status in ("failed", "expired"):
            mark_payment_failed(
                payment=payment,
                status_value=(
                    Payment.Status.EXPIRED
                    if hp_status == "expired"
                    else Payment.Status.FAILED
                ),
                payload=payload,
            )

        return Response(
            {"status": "ok"},
            status=status.HTTP_200_OK,
        )


# =====================================================
# CUSTOMER ORDERS & CUSTOMIZATION ACCESS
# =====================================================

class CustomerOrderViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = OrderSerializer
    authentication_classes = [CustomerJWTAuthentication]
    permission_classes = [IsAuthenticated]
    lookup_field = "order_number"

    def get_throttles(self):
        if getattr(self, "action", None) == "retry_payment":
            self.throttle_scope = "checkout"

        return super().get_throttles()

    def get_queryset(self):
        return (
            Order.objects.filter(customer=self.request.user)
            .prefetch_related(
                "items__product",
                "items__customizations",
                "items__appointments__assigned_artist",
                "payments",
                "appointments__assigned_artist",
                "attachments",
            )
            .order_by("-created_at")
        )

    @action(
        detail=True,
        methods=["post"],
        url_path="retry-payment",
    )
    def retry_payment(self, request, order_number=None):
        with transaction.atomic():
            order = get_object_or_404(
                Order.objects.select_for_update(),
                order_number=order_number,
                customer=request.user,
            )

            if order.payment_status == Order.PaymentStatus.COMPLETED:
                return Response(
                    {"detail": "This order has already been paid."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if order.status == Order.OrderStatus.CANCELLED:
                return Response(
                    {"detail": "Cancelled orders cannot be paid."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Revalidate products before creating or reusing a payment URL.
            # Never silently charge a different amount from the saved order.
            changed_prices = []
            unavailable_products = []
            insufficient_stock = []

            order_items = order.items.select_related("product").all()
            for order_item in order_items:
                product = order_item.product

                if product.is_deleted:
                    unavailable_products.append(order_item.product_name)
                    continue

                current_price = Decimal(str(product.price))
                saved_price = Decimal(str(order_item.unit_price))

                if current_price != saved_price:
                    changed_prices.append(
                        {
                            "product": order_item.product_name,
                            "saved_price": str(saved_price),
                            "current_price": str(current_price),
                        }
                    )

                if (
                    product.is_import
                    and (
                        product.stocks <= 0
                        or order_item.quantity > product.stocks
                    )
                ):
                    insufficient_stock.append(
                        {
                            "product": order_item.product_name,
                            "requested": order_item.quantity,
                            "available": product.stocks,
                        }
                    )

            if unavailable_products or insufficient_stock or changed_prices:
                return Response(
                    {
                        "detail": (
                            "This quotation/order needs to be reviewed before payment "
                            "because product availability, stock, or pricing has changed. "
                            "Please contact Awards Central for an updated quotation."
                        ),
                        "unavailable_products": unavailable_products,
                        "insufficient_stock": insufficient_stock,
                        "changed_prices": changed_prices,
                    },
                    status=status.HTTP_409_CONFLICT,
                )

            recent_cutoff = (
                timezone.now() - timezone.timedelta(seconds=60)
            )

            recent_pending = (
                order.payments.filter(
                    status=Payment.Status.PENDING,
                    created_at__gte=recent_cutoff,
                )
                .exclude(checkout_url="")
                .order_by("-created_at")
                .first()
            )

            if recent_pending:
                return Response(
                    {
                        "order": OrderSerializer(
                            order,
                            context={"request": request},
                        ).data,
                        "payment_url": recent_pending.checkout_url,
                        "reference_number": recent_pending.reference_number,
                        "mode": (
                            "simulated"
                            if recent_pending.is_simulated
                            else "hitpay"
                        ),
                    }
                )

            try:
                payment, mode = _initiate_payment_for_order(
                    order,
                    request=request,
                )
            except HitPayError as exc:
                return Response(
                    {"detail": str(exc)},
                    status=status.HTTP_502_BAD_GATEWAY,
                )

        return Response(
            {
                "order": OrderSerializer(
                    order,
                    context={"request": request},
                ).data,
                "payment_url": payment.checkout_url,
                "reference_number": payment.reference_number,
                "mode": mode,
            }
        )


class CustomizationAccessView(APIView):
    """
    Verifies whether the authenticated customer has completed payment
    for a product or specific order item.
    """

    authentication_classes = [CustomerJWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        product_id = request.query_params.get("product_id")
        order_item_id = request.query_params.get("order_item_id")

        if not product_id or not str(product_id).isdigit():
            return Response(
                {
                    "detail": (
                        "A valid product_id query parameter is required."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        product_id_int = int(product_id)

        paid_items = list(
            OrderItem.objects.filter(
                order__customer=request.user,
                order__payment_status=Order.PaymentStatus.COMPLETED,
                product_id=product_id_int,
            )
            .select_related("order", "product")
            .prefetch_related(
                "customizations",
                "appointments__assigned_artist",
                "order__appointments__assigned_artist",
            )
            .order_by("-order__paid_at", "-id")
        )

        selected_item = None

        if order_item_id and str(order_item_id).isdigit():
            target_id = int(order_item_id)

            selected_item = next(
                (
                    item
                    for item in paid_items
                    if item.id == target_id
                ),
                None,
            )

        if not selected_item and paid_items:
            selected_item = paid_items[0]

        pending_item = None

        if not paid_items:
            pending_item = (
                OrderItem.objects.filter(
                    order__customer=request.user,
                    order__payment_status=Order.PaymentStatus.PENDING,
                    product_id=product_id_int,
                )
                .select_related("order")
                .order_by("-id")
                .first()
            )

        def serialize_paid_item(item: OrderItem):
            item_data = OrderItemSerializer(
                item,
                context={"request": request},
            ).data

            item_data["order_number"] = item.order.order_number
            item_data["order_status"] = item.order.status
            item_data["validation_status"] = item.order.validation_status
            item_data["paid_at"] = item.order.paid_at

            return item_data

        return Response(
            {
                "has_access": bool(paid_items),
                "paid_order_items": [
                    serialize_paid_item(item)
                    for item in paid_items
                ],
                "selected_order_item": (
                    serialize_paid_item(selected_item)
                    if selected_item else None
                ),
                "pending_order_number": (
                    pending_item.order.order_number
                    if pending_item else None
                ),
            }
        )


class CustomerArtistAppointmentViewSet(viewsets.ModelViewSet):
    serializer_class = ArtistAppointmentSerializer
    authentication_classes = [CustomerJWTAuthentication]
    permission_classes = [IsAuthenticated]
    throttle_scope = "appointments"

    http_method_names = [
        "get",
        "post",
        "patch",
        "head",
        "options",
    ]

    def get_queryset(self):
        return (
            ArtistAppointment.objects.filter(
                customer=self.request.user
            )
            .select_related(
                "customer",
                "order",
                "order_item",
                "product",
                "customization",
                "assigned_artist",
                "assigned_by",
            )
            .order_by("-created_at")
        )

    def perform_create(self, serializer):
        order = serializer.validated_data["order"]
        with transaction.atomic():
            order = Order.objects.select_for_update().get(pk=order.pk)
            if order.customer_id != self.request.user.id:
                raise PermissionDenied("You do not own this order.")
            if order.payment_status != Order.PaymentStatus.COMPLETED:
                raise PermissionDenied(
                    "Artist appointments are available after order payment is completed."
                )
            if order.appointments.exists():
                raise ValidationError("An artist appointment has already been booked for this order.")

            customization = serializer.validated_data.get("customization")
            serializer.save(
                customer=self.request.user,
                order=order,
                order_item=None,
                product=None,
                customization=customization,
                status=ArtistAppointment.AppointmentStatus.PENDING_ASSIGNMENT,
            )

    def perform_update(self, serializer):
        appointment = self.get_object()

        if (
            appointment.status
            == ArtistAppointment.AppointmentStatus.COMPLETED
        ):
            raise ValidationError(
                "Completed appointments cannot be modified."
            )

        serializer.save()


# =====================================================
# ADMIN: ORDERS VALIDATION, RECEIPTS, ARTISTS & APPOINTMENTS
# =====================================================

class AdminOrderViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = OrderSerializer
    authentication_classes = [JWTAuthentication]
    permission_classes = [AnyOrderRBACPermission]

    rbac_action_any_permissions = {
        "list": ["orders.view", "orders.validate", "orders.manage"],
        "retrieve": ["orders.view", "orders.validate", "orders.manage"],
        "receipt_pdf": ["orders.view"],
        "validate_order": [
            "orders.validate",
            "orders.manage",
        ],
        "update_status": [
            "orders.manage",
            "orders.validate",
        ],
        "verify_hitpay": [
            "orders.verify_hitpay",
            "orders.validate",
            "orders.manage",
            "orders.view",
        ],
    }

    def get_queryset(self):
        qs = (
            Order.objects.select_related(
                "customer",
                "validated_by",
            )
            .prefetch_related(
                "items__product",
                "items__customizations",
                "items__appointments__assigned_artist",
                "payments",
                "appointments__assigned_artist",
                "attachments",
            )
            .order_by("-created_at")
        )

        search = (
            self.request.query_params.get("search") or ""
        ).strip()

        if search:
            qs = qs.filter(
                Q(order_number__icontains=search)
                | Q(customer_name__icontains=search)
                | Q(customer_email__icontains=search)
                | Q(payments__reference_number__icontains=search)
                | Q(
                    payments__hitpay_payment_request_id__icontains=search
                )
            ).distinct()

        payment_status = (
            self.request.query_params.get("payment_status") or ""
        ).strip()

        if payment_status:
            qs = qs.filter(
                payment_status=payment_status
            )

        validation_status = (
            self.request.query_params.get("validation_status") or ""
        ).strip()

        if validation_status:
            qs = qs.filter(
                validation_status=validation_status
            )

        order_status = (
            self.request.query_params.get("status") or ""
        ).strip()

        if order_status:
            qs = qs.filter(
                status=order_status
            )

        customer_id = (
            self.request.query_params.get("customer_id") or ""
        ).strip()

        if customer_id.isdigit():
            qs = qs.filter(
                customer_id=int(customer_id)
            )

        return qs

    # -------------------------------------------------
    # GENERATE / PREVIEW / DOWNLOAD RECEIPT PDF
    # -------------------------------------------------

    @action(
        detail=True,
        methods=["get"],
        url_path="receipt-pdf",
    )
    def receipt_pdf(self, request, pk=None):
        """
        Generate an order receipt PDF.

        Preview:
            GET /api/orders/admin/orders/{id}/receipt-pdf/

        Download:
            GET /api/orders/admin/orders/{id}/receipt-pdf/?download=true
        """

        order = self.get_object()

        if (
            order.payment_status
            != Order.PaymentStatus.COMPLETED
        ):
            return Response(
                {
                    "detail": (
                        "A receipt can only be generated "
                        "for a successfully paid order."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        payment = (
            order.payments.filter(
                status=Payment.Status.COMPLETED
            )
            .order_by("-created_at")
            .first()
        )

        if not payment:
            return Response(
                {
                    "detail": (
                        "No completed payment transaction "
                        "was found for this order."
                    )
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        # Make sure the order has a receipt number.
        ensure_order_receipt(order)
        order.refresh_from_db()

        try:
            from weasyprint import HTML

            receipt_html = _build_order_receipt_pdf_html(
                order,
                payment,
            )

            pdf_file = HTML(
                string=receipt_html,
                base_url=request.build_absolute_uri("/"),
            ).write_pdf()

        except ImportError:
            return Response(
                {
                    "detail": (
                        "PDF generation is not configured. "
                        "Please install WeasyPrint on the server."
                    )
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        except Exception:
            return Response(
                {
                    "detail": (
                        "Unable to generate the receipt PDF. "
                        "Please check the PDF generation dependencies "
                        "and server logs."
                    )
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        receipt_filename = (
            f"Receipt-{order.receipt_number or order.order_number}.pdf"
        )

        download = (
            request.query_params.get("download", "")
            .strip()
            .lower()
            == "true"
        )

        disposition = (
            "attachment"
            if download
            else "inline"
        )

        response = HttpResponse(
            pdf_file,
            content_type="application/pdf",
        )

        response["Content-Disposition"] = (
            f'{disposition}; filename="{receipt_filename}"'
        )

        response["Cache-Control"] = "private, no-store"

        return response

    # -------------------------------------------------
    # VALIDATE ORDER
    # -------------------------------------------------

    @action(
        detail=True,
        methods=["post"],
        url_path="validate",
    )
    def validate_order(self, request, pk=None):
        order = self.get_object()
        old_validation_status = order.validation_status
        old_status = order.status
        old_validation_notes = order.validation_notes

        serializer = AdminOrderValidateSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        v_status = serializer.validated_data["validation_status"]
        v_notes = serializer.validated_data.get(
            "validation_notes",
            "",
        )

        if (
            v_status == Order.ValidationStatus.APPROVED
            and order.payment_status
            != Order.PaymentStatus.COMPLETED
        ):
            return Response(
                {
                    "detail": (
                        "Cannot approve order validation before "
                        "HitPay payment is completed."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        order.validation_status = v_status
        order.validation_notes = v_notes
        order.validated_by = request.user
        order.validated_at = timezone.now()

        if (
            v_status == Order.ValidationStatus.APPROVED
            and order.status == Order.OrderStatus.PAID
        ):
            order.status = Order.OrderStatus.VALIDATED

        elif (
            v_status == Order.ValidationStatus.REJECTED
            and order.status in (
                Order.OrderStatus.PAID,
                Order.OrderStatus.VALIDATED,
            )
        ):
            order.status = Order.OrderStatus.PAID

        order.save(
            update_fields=[
                "validation_status",
                "validation_notes",
                "validated_by",
                "validated_at",
                "status",
                "updated_at",
            ]
        )
        log_admin_action(
            request, action="order_validation_updated", object_type="order",
            object_id=order.pk,
            details={
                "order_number": order.order_number,
                "validation_status": {"old": old_validation_status,
                                      "new": order.validation_status},
                "status": {"old": old_status, "new": order.status},
                "validation_notes_changed": old_validation_notes != v_notes,
            },
        )

        return Response(
            {
                "message": "Order validation updated.",
                "order": OrderSerializer(
                    order,
                    context={"request": request},
                ).data,
            }
        )

    # -------------------------------------------------
    # UPDATE ORDER STATUS
    # -------------------------------------------------

    @action(
        detail=True,
        methods=["patch", "post"],
        url_path="status",
    )
    def update_status(self, request, pk=None):
        order = self.get_object()
        old_status = order.status

        serializer = AdminOrderStatusSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        order.status = serializer.validated_data["status"]

        order.save(
            update_fields=[
                "status",
                "updated_at",
            ]
        )
        log_admin_action(
            request, action="order_status_updated", object_type="order",
            object_id=order.pk,
            details={"order_number": order.order_number,
                     "status": {"old": old_status, "new": order.status}},
        )

        return Response(
            {
                "message": "Order status updated.",
                "order": OrderSerializer(
                    order,
                    context={"request": request},
                ).data,
            }
        )

    # -------------------------------------------------
    # VERIFY HITPAY
    # -------------------------------------------------

    @action(
        detail=True,
        methods=["post"],
        url_path="verify-hitpay",
    )
    def verify_hitpay(self, request, pk=None):
        order = self.get_object()

        payment = (
            order.payments
            .order_by("-created_at")
            .first()
        )

        if not payment:
            return Response(
                {
                    "detail": (
                        "No HitPay payment request found "
                        "for this order."
                    )
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        if payment.is_simulated:
            return Response(
                {
                    "message": (
                        "This payment was created in local "
                        "HitPay sandbox simulation mode."
                    ),
                    "order": OrderSerializer(
                        order,
                        context={"request": request},
                    ).data,
                }
            )

        if not payment.hitpay_payment_request_id:
            return Response(
                {
                    "detail": "Missing HitPay payment request ID."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not is_hitpay_configured():
            return Response(
                {
                    "detail": (
                        "HITPAY_API_KEY is not configured "
                        "on the server."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            hp_data = get_hitpay_payment_request(
                payment.hitpay_payment_request_id
            )

        except HitPayError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        hp_status = str(
            hp_data.get("status", "")
        ).lower()

        if hp_status == "completed":
            payments_list = hp_data.get("payments") or []

            first_pmt = (
                payments_list[0]
                if payments_list else {}
            )

            order = mark_payment_completed(
                payment=payment,
                payment_method=str(
                    first_pmt.get("payment_type", "")
                ),
                hitpay_payment_id=str(
                    first_pmt.get("id", "")
                ),
                payload=hp_data,
            )

        elif hp_status in ("failed", "expired"):
            order = mark_payment_failed(
                payment=payment,
                status_value=(
                    Payment.Status.EXPIRED
                    if hp_status == "expired"
                    else Payment.Status.FAILED
                ),
                payload=hp_data,
            )

        return Response(
            {
                "message": f"HitPay status: {hp_status}",
                "order": OrderSerializer(
                    order,
                    context={"request": request},
                ).data,
            }
        )


# =====================================================
# ADMIN: ARTISTS
# =====================================================

class AdminArtistViewSet(viewsets.ModelViewSet):
    serializer_class = ArtistSerializer
    authentication_classes = [JWTAuthentication]
    permission_classes = [AnyOrderRBACPermission]

    rbac_action_any_permissions = {
        "list": [
            "artists.view",
            "artists.manage",
            "appointments.view",
            "appointments.assign",
            "orders.view",
        ],
        "retrieve": [
            "artists.view",
            "artists.manage",
            "appointments.view",
            "appointments.assign",
            "orders.view",
        ],
        "create": [
            "artists.add",
            "artists.manage",
            "orders.manage",
            "appointments.assign",
        ],
        "update": [
            "artists.edit",
            "artists.toggle",
            "artists.manage",
            "orders.manage",
            "appointments.assign",
        ],
        "partial_update": [
            "artists.edit",
            "artists.toggle",
            "artists.manage",
            "orders.manage",
            "appointments.assign",
        ],
        "destroy": [
            "artists.manage",
            "orders.manage",
        ],
    }

    def get_queryset(self):
        return (
            Artist.objects.annotate(
                assigned_count=Count("appointments")
            )
            .order_by("name")
        )

    def _artist_audit_values(self, artist):
        return {
            "name": artist.name,
            "email": artist.email,
            "specialty": artist.specialty,
            "is_active": artist.is_active,
        }

    def perform_create(self, serializer):
        artist = serializer.save()
        log_admin_action(
            self.request, action="artist_created", object_type="artist",
            object_id=artist.pk, details=self._artist_audit_values(artist),
        )

    def perform_update(self, serializer):
        before = self._artist_audit_values(serializer.instance)
        artist = serializer.save()
        after = self._artist_audit_values(artist)
        changes = {key: {"old": before[key], "new": after[key]}
                   for key in before if before[key] != after[key]}
        log_admin_action(
            self.request, action="artist_updated", object_type="artist",
            object_id=artist.pk,
            details={"name": artist.name, "changes": changes},
        )

    def perform_destroy(self, instance):
        details = self._artist_audit_values(instance)
        artist_id = instance.pk
        instance.delete()
        log_admin_action(
            self.request, action="artist_deleted", object_type="artist",
            object_id=artist_id, details=details,
        )


# =====================================================
# ADMIN: APPOINTMENTS
# =====================================================

class AdminAppointmentViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ArtistAppointmentSerializer
    authentication_classes = [JWTAuthentication]
    permission_classes = [AnyOrderRBACPermission]

    rbac_action_any_permissions = {
        "list": [
            "appointments.view",
            "orders.view",
        ],
        "retrieve": [
            "appointments.view",
            "orders.view",
        ],
        "assign_artist": [
            "appointments.assign",
            "orders.validate",
            "orders.manage",
        ],
    }

    def get_queryset(self):
        qs = (
            ArtistAppointment.objects.select_related(
                "customer",
                "order",
                "order_item",
                "product",
                "customization",
                "assigned_artist",
                "assigned_by",
            )
            .order_by("-created_at")
        )

        status_filter = (
            self.request.query_params.get("status") or ""
        ).strip()

        if status_filter:
            qs = qs.filter(
                status=status_filter
            )

        search = (
            self.request.query_params.get("search") or ""
        ).strip()

        if search:
            qs = qs.filter(
                Q(project_title__icontains=search)
                | Q(order__order_number__icontains=search)
                | Q(customer__email__icontains=search)
                | Q(customer__first_name__icontains=search)
                | Q(customer__last_name__icontains=search)
                | Q(product__product_name__icontains=search)
            )

        return qs

    @action(
        detail=True,
        methods=["post"],
        url_path="assign-artist",
    )
    def assign_artist(self, request, pk=None):
        appointment = self.get_object()
        old_artist = appointment.assigned_artist.name if appointment.assigned_artist else None
        old_status = appointment.status

        serializer = AdminAssignArtistSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        artist = get_object_or_404(
            Artist,
            pk=serializer.validated_data["artist_id"],
        )

        if not artist.is_active:
            return Response(
                {
                    "detail": "Cannot assign an inactive artist."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        appointment.assigned_artist = artist
        appointment.assigned_by = request.user
        appointment.assigned_at = timezone.now()
        appointment.status = serializer.validated_data["status"]
        appointment.admin_notes = serializer.validated_data.get(
            "admin_notes",
            "",
        )

        appointment.save(
            update_fields=[
                "assigned_artist",
                "assigned_by",
                "assigned_at",
                "status",
                "admin_notes",
                "updated_at",
            ]
        )
        log_admin_action(
            request, action="appointment_artist_assigned",
            object_type="artist_appointment", object_id=appointment.pk,
            details={
                "project_title": appointment.project_title,
                "artist": {"old": old_artist, "new": artist.name},
                "status": {"old": old_status, "new": appointment.status},
            },
        )

        return Response(
            {
                "message": (
                    f"Assigned {artist.name} "
                    f"to {appointment.project_title}."
                ),
                "appointment": ArtistAppointmentSerializer(
                    appointment,
                    context={"request": request},
                ).data,
            }
        )


# =====================================================
# ADMIN: CUSTOMERS
# =====================================================

class AdminCustomerViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AdminCustomerSerializer
    authentication_classes = [JWTAuthentication]
    permission_classes = [AnyOrderRBACPermission]

    rbac_action_any_permissions = {
        "list": [
            "customers.view",
            "orders.view",
        ],
        "retrieve": [
            "customers.view",
            "orders.view",
        ],
        "orders": [
            "customers.view",
            "orders.view",
        ],
    }

    def get_queryset(self):
        qs = Customer.objects.annotate(
            orders_count=Count(
                "orders",
                distinct=True,
            ),
            paid_orders_count=Count(
                "orders",
                filter=Q(
                    orders__payment_status=Order.PaymentStatus.COMPLETED
                ),
                distinct=True,
            ),
            total_spent=Coalesce(
                Sum(
                    "orders__total_amount",
                    filter=Q(
                        orders__payment_status=Order.PaymentStatus.COMPLETED
                    ),
                ),
                Value(Decimal("0.00")),
                output_field=DecimalField(
                    max_digits=12,
                    decimal_places=2,
                ),
            ),
            last_order_at=Max("orders__created_at"),
        ).order_by("-date_joined")

        search = (
            self.request.query_params.get("search") or ""
        ).strip()

        if search:
            qs = qs.filter(
                Q(email__icontains=search)
                | Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(phone_number__icontains=search)
                | Q(city__icontains=search)
                | Q(province__icontains=search)
            )

        is_active = (
            self.request.query_params.get("is_active") or ""
        ).strip().lower()

        if is_active in ("true", "false"):
            qs = qs.filter(
                is_active=(is_active == "true")
            )

        has_orders = (
            self.request.query_params.get("has_orders") or ""
        ).strip().lower()
        if has_orders == "true":
            qs = qs.filter(orders_count__gt=0)
        elif has_orders == "false":
            qs = qs.filter(orders_count=0)

        return qs

    @action(
        detail=True,
        methods=["get"],
        url_path="orders",
    )
    def orders(self, request, pk=None):
        customer = self.get_object()

        orders_qs = (
            Order.objects.filter(customer=customer)
            .select_related(
                "customer",
                "validated_by",
            )
            .prefetch_related(
                "items__product",
                "items__customizations",
                "items__appointments__assigned_artist",
                "payments",
                "appointments__assigned_artist",
                "attachments",
            )
            .order_by("-created_at")
        )

        return Response(
            {
                "customer": AdminCustomerSerializer(
                    customer
                ).data,
                "orders": OrderSerializer(
                    orders_qs,
                    many=True,
                    context={"request": request},
                ).data,
            }
        )
