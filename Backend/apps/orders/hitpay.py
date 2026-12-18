import hashlib
import hmac
import json
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.products.models import Product, ProductSale
from .models import Order, Payment
from .receipt_email import ensure_order_receipt, send_order_receipt_email


class HitPayError(Exception):
    """Raised when communicating with the HitPay API fails."""


def is_hitpay_configured() -> bool:
    return bool(getattr(settings, "HITPAY_API_KEY", "").strip())


def create_hitpay_payment_request(
    *,
    order: Order,
    reference_number: str,
    redirect_url: str,
    webhook_url: str,
) -> tuple[dict[str, Any], dict[str, Any]]:
    """
    Create a HitPay Payment Request via POST /v1/payment-requests.
    Returns (request_payload, hitpay_response_json).
    """
    api_key = getattr(settings, "HITPAY_API_KEY", "").strip()
    if not api_key:
        raise HitPayError("HITPAY_API_KEY is not configured.")

    base_url = getattr(
        settings,
        "HITPAY_API_BASE_URL",
        "https://api.sandbox.hit-pay.com/v1",
    ).rstrip("/")

    payload = {
        "amount": f"{order.total_amount:.2f}",
        "currency": order.currency.upper(),
        "reference_number": reference_number,
        "redirect_url": redirect_url,
        "webhook": webhook_url,
        "purpose": f"Awards Central Order {order.order_number}",
    }

    if order.customer_email:
        payload["email"] = order.customer_email
    if order.customer_name:
        payload["name"] = order.customer_name
    if order.customer_phone:
        payload["phone"] = order.customer_phone

    encoded_body = urllib.parse.urlencode(payload).encode("utf-8")
    req = urllib.request.Request(
        f"{base_url}/payment-requests",
        data=encoded_body,
        method="POST",
        headers={
            "X-BUSINESS-API-KEY": api_key,
            "X-Requested-With": "XMLHttpRequest",
            "Content-Type": "application/x-www-form-urlencoded",
            "Accept": "application/json",
        },
    )

    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            response_data = json.loads(resp.read().decode("utf-8"))
            return payload, response_data
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        raise HitPayError(
            f"HitPay API returned {exc.code}: {body}"
        ) from exc
    except urllib.error.URLError as exc:
        raise HitPayError(
            f"Unable to connect to HitPay API: {exc.reason}"
        ) from exc


def get_hitpay_payment_request(payment_request_id: str) -> dict[str, Any]:
    """
    Retrieve a HitPay Payment Request via GET /v1/payment-requests/{id}.
    """
    api_key = getattr(settings, "HITPAY_API_KEY", "").strip()
    if not api_key:
        raise HitPayError("HITPAY_API_KEY is not configured.")

    base_url = getattr(
        settings,
        "HITPAY_API_BASE_URL",
        "https://api.sandbox.hit-pay.com/v1",
    ).rstrip("/")

    req = urllib.request.Request(
        f"{base_url}/payment-requests/{urllib.parse.quote(payment_request_id)}",
        method="GET",
        headers={
            "X-BUSINESS-API-KEY": api_key,
            "Accept": "application/json",
        },
    )

    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        raise HitPayError(
            f"HitPay status check returned {exc.code}: {body}"
        ) from exc
    except urllib.error.URLError as exc:
        raise HitPayError(
            f"Unable to reach HitPay API: {exc.reason}"
        ) from exc


def verify_hitpay_webhook_signature(
    *,
    raw_body: bytes,
    signature_header: str,
    form_data: dict[str, Any] | None = None,
) -> bool:
    """
    Verify HitPay webhook authenticity.

    Supports both:
    1. Modern JSON webhooks with `Hitpay-Signature` header (HMAC-SHA256 of raw body
       using HITPAY_WEBHOOK_SALT or HITPAY_SALT).
    2. Legacy form-urlencoded webhooks with `hmac` field (sorted key+value
       concatenation hashed with HITPAY_SALT).
    """
    webhook_salt = getattr(settings, "HITPAY_WEBHOOK_SALT", "").strip()
    api_salt = getattr(settings, "HITPAY_SALT", "").strip()

    if signature_header:
        secret = webhook_salt or api_salt
        if not secret:
            return False
        computed = hmac.new(
            secret.encode("utf-8"),
            raw_body,
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(computed.lower(), signature_header.strip().lower())

    if form_data and "hmac" in form_data and api_salt:
        received_hmac = str(form_data.get("hmac", "")).strip()
        pairs = []
        for key in sorted(form_data.keys()):
            if key == "hmac":
                continue
            val = form_data[key]
            if val is None:
                val = ""
            pairs.append(f"{key}{val}")
        payload_string = "".join(pairs)
        computed = hmac.new(
            api_salt.encode("utf-8"),
            payload_string.encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(computed.lower(), received_hmac.lower())

    return False


@transaction.atomic
def mark_payment_completed(
    *,
    payment: Payment,
    payment_method: str = "",
    hitpay_payment_id: str = "",
    payload: dict[str, Any] | None = None,
) -> Order:
    """
    Idempotently mark a Payment and its parent Order as paid,
    create ProductSale records, and deduct product stock.
    """
    locked_payment = (
        Payment.objects.select_for_update()
        .select_related("order")
        .get(pk=payment.pk)
    )
    order = Order.objects.select_for_update().get(pk=locked_payment.order_id)

    was_already_paid = order.payment_status == Order.PaymentStatus.COMPLETED
    now = timezone.now()

    locked_payment.status = Payment.Status.COMPLETED
    if payment_method:
        locked_payment.payment_method = payment_method
    if hitpay_payment_id:
        locked_payment.hitpay_payment_id = hitpay_payment_id
    if payload:
        locked_payment.webhook_payload = payload
    if not locked_payment.paid_at:
        locked_payment.paid_at = now
    locked_payment.save()

    if not was_already_paid:
        order.payment_status = Order.PaymentStatus.COMPLETED
        order.paid_at = now
        if order.status in (
            Order.OrderStatus.PENDING_PAYMENT,
            Order.OrderStatus.PAYMENT_FAILED,
        ):
            order.status = Order.OrderStatus.PAID
        order.save(
            update_fields=["payment_status", "paid_at", "status", "updated_at"]
        )

        for item in order.items.select_related("product").all():
            ProductSale.objects.create(
                product=item.product,
                quantity=item.quantity,
                status=ProductSale.SaleStatus.CONFIRMED,
            )
            product = Product.objects.select_for_update().get(pk=item.product_id)
            if product.stocks >= item.quantity:
                product.stocks -= item.quantity
            else:
                product.stocks = 0
            product.save(update_fields=["stocks", "updated_at"])

        ensure_order_receipt(order)
        order_id = order.pk
        payment_id = locked_payment.pk
        transaction.on_commit(
            lambda: send_order_receipt_email(
                Order.objects.get(pk=order_id),
                Payment.objects.filter(pk=payment_id).first(),
            )
        )

    return order


@transaction.atomic
def mark_payment_failed(
    *,
    payment: Payment,
    status_value: str = Payment.Status.FAILED,
    payload: dict[str, Any] | None = None,
) -> Order:
    locked_payment = (
        Payment.objects.select_for_update()
        .select_related("order")
        .get(pk=payment.pk)
    )
    order = Order.objects.select_for_update().get(pk=locked_payment.order_id)

    if order.payment_status == Order.PaymentStatus.COMPLETED:
        return order

    locked_payment.status = status_value
    if payload:
        locked_payment.webhook_payload = payload
    locked_payment.save()

    order.payment_status = Order.PaymentStatus.FAILED
    if order.status == Order.OrderStatus.PENDING_PAYMENT:
        order.status = Order.OrderStatus.PAYMENT_FAILED
    order.save(update_fields=["payment_status", "status", "updated_at"])

    return order
