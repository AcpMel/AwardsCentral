
"use client";
import Button from "@/components/ui/Button";

import { useRef } from "react";
import Image from "next/image";
import type { Order } from "@/types/order";

interface Props {
    order: Order;
    onClose: () => void;
}

function money(value: number | string, currency = "PHP") {
    return new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency,
        minimumFractionDigits: 2,
    }).format(Number(value) || 0);
}

function formatDate(value: string | null | undefined) {
    if (!value) return "—";

    return new Date(value).toLocaleString("en-PH", {
        dateStyle: "medium",
        timeStyle: "short",
    });
}

export default function OrderReceiptModal({ order, onClose }: Props) {
    const receiptRef = useRef<HTMLElement>(null);
    const receiptNumber = order.receipt_number || order.order_number;
    const payment = order.latest_payment;

    function printReceipt() {
        const content = receiptRef.current;
        if (!content) return;

        const popup = window.open("", "_blank", "width=900,height=1100");

        if (!popup) {
            window.print();
            return;
        }

        const appStyles = Array.from(document.styleSheets)
            .map((sheet) => {
                if (sheet.href) {
                    return `<link rel="stylesheet" href="${sheet.href}">`;
                }

                try {
                    return `<style>${Array.from(sheet.cssRules)
                        .map((rule) => rule.cssText)
                        .join("")}</style>`;
                } catch {
                    return "";
                }
            })
            .join("");

        popup.document.write(`<!doctype html>
            <html lang="en">
            <head>
                <meta charset="utf-8">
                <title>ACP Payment Receipt ${receiptNumber}</title>
                ${appStyles}

                <style>
                    * {
                        box-sizing: border-box;
                    }

                    body {
                        margin: 0;
                        padding: 12mm;
                        background: #fff;
                        color: #24231f;
                        font: 12px Arial, Helvetica, sans-serif;
                    }

                    .receipt {
                        max-width: 186mm;
                        margin: 0 auto;
                    }

                    .brand {
                        display: flex;
                        align-items: center;
                        gap: 16px;
                        padding: 20px 0 16px;
                        border-bottom: 1px solid #dfd6c1;
                    }

                    .brand-logo {
                        display: block;
                        width: 56px;
                        height: 56px;
                        object-fit: contain;
                        flex-shrink: 0;
                    }

                    .brand-name {
                        margin: 0;
                        color: #222;
                        font: 700 19px Georgia, serif;
                        letter-spacing: .06em;
                    }

                    .brand-sub {
                        margin: 5px 0 0;
                        color: #746f63;
                        font-size: 10px;
                        letter-spacing: .12em;
                        text-transform: uppercase;
                    }

                    .contacts {
                        margin-left: auto;
                        color: #625c50;
                        text-align: right;
                        font-size: 10px;
                        line-height: 1.7;
                    }

                    .heading {
                        display: flex;
                        justify-content: space-between;
                        align-items: flex-start;
                        gap: 20px;
                        margin: 25px 0 18px;
                    }

                    .heading h1 {
                        margin: 0;
                        color: #28251e;
                        font: 600 25px Georgia, serif;
                        letter-spacing: .03em;
                    }

                    .heading p {
                        margin: 6px 0 0;
                        color: #777064;
                    }

                    .paid {
                        padding: 7px 12px;
                        border: 1px solid #26734d;
                        color: #17613b;
                        font-size: 10px;
                        font-weight: bold;
                        letter-spacing: .12em;
                    }

                    .meta {
                        display: grid;
                        grid-template-columns: 1fr 1fr;
                        gap: 14px;
                        margin-bottom: 18px;
                    }

                    .panel {
                        padding: 14px 16px;
                        border: 1px solid #e1ddcf;
                        border-radius: 4px;
                    }

                    .panel h2 {
                        margin: 0 0 11px;
                        color: #9a7938;
                        font-size: 10px;
                        letter-spacing: .13em;
                        text-transform: uppercase;
                    }

                    .row {
                        display: flex;
                        justify-content: space-between;
                        gap: 16px;
                        margin: 7px 0;
                        color: #676257;
                    }

                    .row strong {
                        text-align: right;
                        color: #24231f;
                        font-weight: 600;
                        overflow-wrap: anywhere;
                    }

                    .section-title {
                        margin: 22px 0 9px;
                        color: #9a7938;
                        font-size: 10px;
                        font-weight: bold;
                        letter-spacing: .13em;
                        text-transform: uppercase;
                    }

                    table {
                        width: 100%;
                        border-collapse: collapse;
                    }

                    th {
                        padding: 10px 9px;
                        background: #f3efe5;
                        color: #62563d;
                        text-align: left;
                        font-size: 9px;
                        letter-spacing: .08em;
                        text-transform: uppercase;
                    }

                    td {
                        padding: 10px 9px;
                        border-bottom: 1px solid #e9e5db;
                        color: #302e29;
                    }

                    th:nth-child(2),
                    td:nth-child(2) {
                        text-align: center;
                        width: 12%;
                    }

                    th:nth-child(3),
                    td:nth-child(3),
                    th:nth-child(4),
                    td:nth-child(4) {
                        text-align: right;
                        width: 20%;
                    }

                    .totals {
                        display: flex;
                        justify-content: flex-end;
                        margin-top: 15px;
                    }

                    .total-box {
                        width: 260px;
                        padding: 13px 15px;
                        background: #f7f4ec;
                    }

                    .total-row {
                        display: flex;
                        justify-content: space-between;
                        gap: 20px;
                        margin: 5px 0;
                        color: #655f54;
                    }

                    .total-paid {
                        padding-top: 10px;
                        margin-top: 10px;
                        border-top: 1px solid #d8cfba;
                        color: #28251e;
                        font-size: 14px;
                        font-weight: bold;
                    }

                    .notes {
                        margin-top: 18px;
                        padding: 12px 14px;
                        border-left: 3px solid #c9a34e;
                        background: #faf9f6;
                        color: #666156;
                        line-height: 1.6;
                    }

                    .footer {
                        margin-top: 28px;
                        padding-top: 13px;
                        border-top: 1px solid #dfd6c1;
                        color: #777064;
                        text-align: center;
                        font-size: 10px;
                        line-height: 1.6;
                    }

                    .footer strong {
                        color: #554a30;
                    }

                    @page {
                        size: A4;
                        margin: 0;
                    }

                    @media print {
                        body {
                            padding: 0;
                        }

                        .receipt {
                            max-width: none;
                        }

                        .panel,
                        .notes,
                        table,
                        .totals {
                            break-inside: avoid;
                        }
                    }
                </style>
            </head>

            <body>
                ${content.outerHTML}
            </body>
            </html>`);

        popup.document.close();
        popup.focus();

        // Wait for the receipt logo and other images to load before printing.
        const images = Array.from(popup.document.images);

        Promise.all(
            images.map((image) => {
                if (image.complete) return Promise.resolve();

                return new Promise<void>((resolve) => {
                    image.onload = () => resolve();
                    image.onerror = () => resolve();
                });
            })
        ).then(() => {
            popup.print();
        });
    }

    return (
        <div
            className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/70 p-4"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div className="my-6 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">

                {/* MODAL HEADER */}
                <header className="flex items-center justify-between gap-4 border-b border-gray-200 bg-gray-50 px-6 py-4">
                    <div>
                        <h2 className="font-bold text-gray-900">
                            ACP Payment Receipt
                        </h2>

                        <p className="mt-1 text-xs text-gray-500">
                            {receiptNumber}
                        </p>
                    </div>

                    <div className="flex gap-2">
                        <Button
                            type="button"
                            onClick={printReceipt}
                            className="rounded-lg bg-[#171715] px-4 py-2 text-xs font-semibold text-white hover:bg-[#a27b31]"
                        >
                            Print / Save PDF
                        </Button>

                        <Button
                            type="button"
                            onClick={onClose}
                            className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700"
                        >
                            Close
                        </Button>
                    </div>
                </header>

                {/* RECEIPT PREVIEW */}
                <div className="overflow-y-auto bg-gray-100 p-4 sm:p-6">
                    <article
                        ref={receiptRef}
                        className="receipt mx-auto max-w-3xl border border-[#e1ddcf] border-t-[7px] border-t-[#c9a34e] bg-white p-6 text-xs text-[#24231f] shadow-sm sm:p-10"
                    >

                        {/* BRAND HEADER */}
                        <div className="brand flex flex-wrap items-center gap-4 border-b border-[#dfd6c1] pb-5">

                            <Image
                                src="/images/acp_logo.png"
                                alt="Awards Central Philippines Logo"
                                width={80}
                                height={80}
                                className="brand-logo h-14 w-14 shrink-0 object-contain"
                                priority
                            />

                            <div>
                                <h1 className="brand-name font-serif text-lg font-bold tracking-wider text-[#222]">
                                    AWARDS CENTRAL PHILIPPINES INC.
                                </h1>

                                <p className="brand-sub mt-1 text-[10px] uppercase tracking-[0.15em] text-[#746f63]">
                                    Premium Recognition Awards Manufacturer &amp; Supplier
                                </p>
                            </div>

                            <div className="contacts ml-auto text-right text-[10px] leading-5 text-[#625c50]">
                                <p>www.awardscentral.com.ph</p>
                                <p>(02) 8631 6607 | (02) 7803 4979</p>
                            </div>
                        </div>

                        {/* RECEIPT HEADING */}
                        <div className="mt-7 flex flex-wrap items-start justify-between gap-4">
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9a7938]">
                                    Payment document
                                </p>

                                <h2 className="mt-1 font-serif text-2xl font-semibold tracking-wide text-[#28251e]">
                                    PAYMENT RECEIPT
                                </h2>

                                <p className="mt-2 text-xs text-[#777064]">
                                    Receipt No.{" "}
                                    <strong className="text-[#24231f]">
                                        {receiptNumber}
                                    </strong>
                                </p>
                            </div>

                            <span className="paid border border-emerald-700 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-800">
                                Paid in full
                            </span>
                        </div>

                        {/* CUSTOMER AND PAYMENT DETAILS */}
                        <div className="meta mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">

                            <section className="panel rounded border border-[#e1ddcf] p-4">
                                <h2 className="mb-3 text-[10px] font-bold uppercase tracking-[0.13em] text-[#9a7938]">
                                    Received from
                                </h2>

                                <div className="space-y-2 text-xs">
                                    <p className="row flex justify-between gap-3">
                                        <span className="text-[#676257]">
                                            Customer
                                        </span>

                                        <strong className="text-right">
                                            {order.customer_name || "—"}
                                        </strong>
                                    </p>

                                    <p className="row flex justify-between gap-3">
                                        <span className="text-[#676257]">
                                            Email
                                        </span>

                                        <strong className="break-all text-right">
                                            {order.customer_email || "—"}
                                        </strong>
                                    </p>

                                    <p className="row flex justify-between gap-3">
                                        <span className="text-[#676257]">
                                            Contact
                                        </span>

                                        <strong className="text-right">
                                            {order.customer_phone || "—"}
                                        </strong>
                                    </p>
                                </div>
                            </section>

                            <section className="panel rounded border border-[#e1ddcf] p-4">
                                <h2 className="mb-3 text-[10px] font-bold uppercase tracking-[0.13em] text-[#9a7938]">
                                    Payment details
                                </h2>

                                <div className="space-y-2 text-xs">
                                    <p className="row flex justify-between gap-3">
                                        <span className="text-[#676257]">
                                            Order no.
                                        </span>

                                        <strong className="text-right">
                                            {order.order_number}
                                        </strong>
                                    </p>

                                    <p className="row flex justify-between gap-3">
                                        <span className="text-[#676257]">
                                            Order date
                                        </span>

                                        <strong className="text-right">
                                            {formatDate(order.created_at)}
                                        </strong>
                                    </p>

                                    <p className="row flex justify-between gap-3">
                                        <span className="text-[#676257]">
                                            Payment date
                                        </span>

                                        <strong className="text-right">
                                            {formatDate(order.paid_at)}
                                        </strong>
                                    </p>

                                    <p className="row flex justify-between gap-3">
                                        <span className="text-[#676257]">
                                            Method
                                        </span>

                                        <strong className="text-right">
                                            {payment?.payment_method || "HitPay"}
                                        </strong>
                                    </p>

                                    <p className="row flex justify-between gap-3">
                                        <span className="text-[#676257]">
                                            Reference
                                        </span>

                                        <strong className="text-right">
                                            {payment?.reference_number ||
                                                payment?.hitpay_payment_id ||
                                                "—"}
                                        </strong>
                                    </p>
                                </div>
                            </section>
                        </div>

                        {/* ITEMS PAID */}
                        <h3 className="section-title mb-2 mt-7 text-[10px] font-bold uppercase tracking-[0.13em] text-[#9a7938]">
                            Items paid
                        </h3>

                        <table className="w-full border-collapse text-xs">
                            <thead>
                                <tr className="bg-[#f3efe5] text-[9px] uppercase tracking-wider text-[#62563d]">
                                    <th className="p-2.5 text-left">
                                        Description
                                    </th>

                                    <th className="w-14 p-2.5 text-center">
                                        Qty
                                    </th>

                                    <th className="w-28 p-2.5 text-right">
                                        Unit price
                                    </th>

                                    <th className="w-28 p-2.5 text-right">
                                        Amount
                                    </th>
                                </tr>
                            </thead>

                            <tbody>
                                {order.items.map((item) => (
                                    <tr
                                        key={item.id}
                                        className="border-b border-[#e9e5db]"
                                    >
                                        <td className="p-2.5">
                                            {item.product_name}
                                        </td>

                                        <td className="p-2.5 text-center">
                                            {item.quantity}
                                        </td>

                                        <td className="p-2.5 text-right">
                                            {money(
                                                item.unit_price,
                                                order.currency
                                            )}
                                        </td>

                                        <td className="p-2.5 text-right">
                                            {money(
                                                item.line_total,
                                                order.currency
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        {/* TOTALS */}
                        <div className="totals mt-4 flex justify-end">
                            <div className="total-box w-full max-w-xs bg-[#f7f4ec] p-4 text-xs">
                                <p className="total-row flex justify-between text-[#655f54]">
                                    <span>Subtotal</span>

                                    <strong>
                                        {money(
                                            order.subtotal,
                                            order.currency
                                        )}
                                    </strong>
                                </p>

                                <p className="total-paid mt-3 flex justify-between border-t border-[#d8cfba] pt-3 text-sm font-bold text-[#28251e]">
                                    <span>Total received</span>

                                    <strong>
                                        {money(
                                            order.total_amount,
                                            order.currency
                                        )}
                                    </strong>
                                </p>
                            </div>
                        </div>

                        {/* ORDER NOTES */}
                        {order.order_notes && (
                            <div className="notes mt-5 border-l-[3px] border-[#c9a34e] bg-[#faf9f6] p-3 text-xs leading-5 text-[#666156]">
                                <strong>Order notes:</strong>{" "}
                                {order.order_notes}
                            </div>
                        )}

                        {/* RECEIPT FOOTER */}
                        <footer className="footer mt-8 border-t border-[#dfd6c1] pt-4 text-center text-[10px] leading-5 text-[#777064]">
                            <p className="font-semibold text-[#554a30]">
                                Thank you for choosing Awards Central Philippines.
                            </p>

                            <p>
                                This receipt confirms payment for the order
                                and items listed above.
                            </p>
                        </footer>
                    </article>
                </div>
            </div>
        </div>
    );
}
