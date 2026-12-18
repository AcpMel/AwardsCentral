
import logging
from decimal import Decimal
from html import escape

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.utils import timezone

from .models import Order, Payment, generate_receipt_number

logger = logging.getLogger(__name__)


def ensure_order_receipt(order: Order) -> Order:
    """Assign a unique receipt number if the order does not have one."""
    if order.receipt_number:
        return order

    order.receipt_number = generate_receipt_number()
    order.save(update_fields=["receipt_number", "updated_at"])
    return order


def build_order_receipt_html(
    order: Order,
    payment: Payment | None = None,
) -> str:
    """
    Generate the official Awards Central Philippines HTML receipt.

    This HTML is shared by receipt emails and PDF generation to maintain
    a consistent receipt layout.
    """
    order = ensure_order_receipt(order)

    recipient = (
        order.customer_email
        or getattr(order.customer, "email", "")
        or ""
    ).strip()

    items = list(order.items.select_related("product").all())

    issued_dt = order.paid_at or timezone.now()
    issued_str = issued_dt.strftime("%B %d, %Y")

    deadline_str = (
        order.preferred_deadline.strftime("%B %d, %Y")
        if order.preferred_deadline
        else "—"
    )

    payment_method = (
        (payment.payment_method if payment else "")
        or "HitPay Online Payment"
    )

    total_amount = Decimal(order.total_amount or 0)

    vatable_sales = (
        total_amount / Decimal("1.12")
    ).quantize(Decimal("0.01"))

    vat_amount = (
        total_amount - vatable_sales
    ).quantize(Decimal("0.01"))

    item_rows_html = "".join(
        f"""
        <tr>
            <td style="padding:8px 10px;border:1px solid #d1d5db;">
                {escape(item.product_name)}
            </td>
            <td style="padding:8px 10px;border:1px solid #d1d5db;text-align:center;">
                Standard
            </td>
            <td style="padding:8px 10px;border:1px solid #d1d5db;text-align:center;">
                —
            </td>
            <td style="padding:8px 10px;border:1px solid #d1d5db;text-align:center;">
                {item.quantity}
            </td>
            <td style="padding:8px 10px;border:1px solid #d1d5db;text-align:right;">
                &#8369;{item.unit_price:,.2f}
            </td>
            <td style="padding:8px 10px;border:1px solid #d1d5db;text-align:right;font-weight:600;">
                &#8369;{item.line_total:,.2f}
            </td>
        </tr>
        """
        for item in items
    )

    notes_html = ""

    if order.order_notes:
        notes_html = f"""
        <div style="margin-top:16px;padding:10px;background:#f9fafb;border:1px solid #e5e7eb;">
            <strong>Additional Notes:</strong><br/>
            {escape(order.order_notes)}
        </div>
        """

    html_body = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <title>Official Receipt - {escape(order.receipt_number or '')}</title>
    </head>

    <body>
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:760px;margin:0 auto;color:#171717;border:1px solid #e5e7eb;background:#ffffff;">

        <div style="background:#111111;color:#d4af37;padding:22px 28px;border-bottom:3px solid #d4af37;">
            <h1 style="margin:0;font-size:20px;letter-spacing:1px;">
                AWARDS CENTRAL PHILIPPINES INC.
            </h1>
            <p style="margin:4px 0 0;font-size:12px;color:#e5e7eb;">
                OFFICIAL PAYMENT RECEIPT &middot;
                {escape(order.receipt_number or '')}
            </p>
        </div>

        <div style="padding:22px 28px;font-size:13px;">

            <table style="width:100%;border-collapse:collapse;margin-bottom:18px;">
                <tr>
                    <td style="width:50%;vertical-align:top;padding-right:12px;">

                        <div style="background:#d9d9d9;padding:6px 10px;font-weight:700;">
                            Client Information
                        </div>

                        <p style="margin:6px 0;">
                            <strong>Client's Name:</strong>
                            {escape(order.customer_name or recipient)}
                        </p>

                        <p style="margin:6px 0;">
                            <strong>Email Address:</strong>
                            {escape(recipient)}
                        </p>

                        <p style="margin:6px 0;">
                            <strong>Contact Number:</strong>
                            {escape(order.customer_phone or '—')}
                        </p>

                        <p style="margin:6px 0;">
                            <strong>Address:</strong>
                            {escape(order.shipping_address or '—')}
                        </p>

                    </td>

                    <td style="width:50%;vertical-align:top;padding-left:12px;">

                        <div style="background:#d9d9d9;padding:6px 10px;font-weight:700;">
                            Receipt Information
                        </div>

                        <p style="margin:6px 0;">
                            <strong>Receipt #:</strong>
                            {escape(order.receipt_number or '')}
                        </p>

                        <p style="margin:6px 0;">
                            <strong>Sales Order #:</strong>
                            {escape(order.order_number)}
                        </p>

                        <p style="margin:6px 0;">
                            <strong>Date Issued:</strong>
                            {escape(issued_str)}
                        </p>

                        <p style="margin:6px 0;">
                            <strong>Payment Terms:</strong>
                            {escape(payment_method)}
                        </p>

                        <p style="margin:6px 0;">
                            <strong>Project Deadline:</strong>
                            {escape(deadline_str)}
                        </p>

                    </td>
                </tr>
            </table>

            <table style="width:100%;border-collapse:collapse;font-size:12px;">

                <thead>
                    <tr style="background:#d9d9d9;">
                        <th style="padding:8px 10px;border:1px solid #9ca3af;text-align:left;">
                            Item Description
                        </th>
                        <th style="padding:8px 10px;border:1px solid #9ca3af;text-align:center;">
                            Size
                        </th>
                        <th style="padding:8px 10px;border:1px solid #9ca3af;text-align:center;">
                            Thickness
                        </th>
                        <th style="padding:8px 10px;border:1px solid #9ca3af;text-align:center;">
                            Quantity
                        </th>
                        <th style="padding:8px 10px;border:1px solid #9ca3af;text-align:right;">
                            Unit Price
                        </th>
                        <th style="padding:8px 10px;border:1px solid #9ca3af;text-align:right;">
                            Total
                        </th>
                    </tr>
                </thead>

                <tbody>
                    {item_rows_html}
                </tbody>

            </table>

            <table style="width:320px;margin-left:auto;margin-top:14px;border-collapse:collapse;font-size:12px;">

                <tr>
                    <td style="padding:6px 10px;background:#d9d9d9;border:1px solid #9ca3af;font-weight:700;">
                        Total Amount (Vatable):
                    </td>
                    <td style="padding:6px 10px;border:1px solid #9ca3af;text-align:right;">
                        &#8369;{vatable_sales:,.2f}
                    </td>
                </tr>

                <tr>
                    <td style="padding:6px 10px;background:#d9d9d9;border:1px solid #9ca3af;font-weight:700;">
                        Add 12% VAT:
                    </td>
                    <td style="padding:6px 10px;border:1px solid #9ca3af;text-align:right;">
                        &#8369;{vat_amount:,.2f}
                    </td>
                </tr>

                <tr>
                    <td style="padding:8px 10px;background:#111111;color:#d4af37;border:1px solid #111111;font-weight:700;">
                        Total Amount Paid:
                    </td>
                    <td style="padding:8px 10px;border:1px solid #111111;text-align:right;font-weight:700;">
                        &#8369;{total_amount:,.2f}
                    </td>
                </tr>

            </table>

            {notes_html}

            <p style="margin-top:18px;font-size:11px;color:#6b7280;">
                This receipt confirms your online payment via HitPay.
                Transactions are governed by the Awards Central Philippines
                Inc. Terms and Conditions of Sale.
            </p>

        </div>
    </div>
    </body>
    </html>
    """

    return html_body


def send_order_receipt_email(
    order: Order,
    payment: Payment | None = None,
) -> bool:
    """
    Send the official HTML and plain-text payment receipt email.
    """

    recipient = (
        order.customer_email
        or getattr(order.customer, "email", "")
        or ""
    ).strip()

    if not recipient:
        return False

    order = ensure_order_receipt(order)

    items = list(order.items.select_related("product").all())

    issued_dt = order.paid_at or timezone.now()
    issued_str = issued_dt.strftime("%B %d, %Y")

    deadline_str = (
        order.preferred_deadline.strftime("%B %d, %Y")
        if order.preferred_deadline
        else "—"
    )

    payment_method = (
        (payment.payment_method if payment else "")
        or "HitPay Online Payment"
    )

    reference_no = (
        (payment.reference_number if payment else "")
        or order.order_number
    )

    total_amount = Decimal(order.total_amount or 0)

    vatable_sales = (
        total_amount / Decimal("1.12")
    ).quantize(Decimal("0.01"))

    vat_amount = (
        total_amount - vatable_sales
    ).quantize(Decimal("0.01"))

    text_lines = [
        "AWARDS CENTRAL PHILIPPINES INC.",
        f"OFFICIAL RECEIPT: {order.receipt_number}",
        f"Sales Order #: {order.order_number}",
        f"Date Issued: {issued_str}",
        f"Client Name: {order.customer_name or recipient}",
        f"Email: {recipient}",
        f"Contact Number: {order.customer_phone or '—'}",
        f"Address: {order.shipping_address or '—'}",
        f"Payment Terms: {payment_method} (Ref: {reference_no})",
        f"Project Deadline: {deadline_str}",
        "",
        "ITEMS:",
    ]

    for item in items:
        text_lines.append(
            f"- {item.product_name} | Qty: {item.quantity} "
            f"| Unit: PHP {item.unit_price:,.2f} "
            f"| Total: PHP {item.line_total:,.2f}"
        )

    text_lines.extend(
        [
            "",
            f"Subtotal (Vatable): PHP {vatable_sales:,.2f}",
            f"12% VAT: PHP {vat_amount:,.2f}",
            f"Total Amount Paid: PHP {total_amount:,.2f}",
            "",
            "Thank you for trusting Awards Central Philippines!",
        ]
    )

    html_body = build_order_receipt_html(order, payment)

    try:
        msg = EmailMultiAlternatives(
            subject=(
                f"Official Receipt {order.receipt_number} "
                f"- Order {order.order_number}"
            ),
            body="\n".join(text_lines),
            from_email=getattr(
                settings,
                "DEFAULT_FROM_EMAIL",
                "Awards Central <noreply@awardscentral.ph>",
            ),
            to=[recipient],
        )

        msg.attach_alternative(html_body, "text/html")
        msg.send(fail_silently=False)

        Order.objects.filter(pk=order.pk).update(
            receipt_emailed_at=timezone.now()
        )

        return True

    except Exception as exc:
        logger.warning(
            "Failed to send receipt email for %s: %s",
            order.order_number,
            exc,
        )
        return False
