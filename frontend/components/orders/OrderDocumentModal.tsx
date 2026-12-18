
"use client";
import Button from "@/components/ui/Button";

import { useRef } from "react";
import type { Order } from "@/types/order";

interface OrderDocumentModalProps {
    order: Order;
    docType: "quotation" | "receipt";
    onClose: () => void;
}

function formatMoney(value: number | string): string {
    return Number(value || 0).toLocaleString("en-PH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

function formatLongDate(value?: string | null): string {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
    });
}

function getProductImage(item: Order["items"][number]): string | null {
    if (!("product_image" in item)) return null;

    const image = item.product_image;

    return typeof image === "string" && image.trim()
        ? image
        : null;
}

export default function OrderDocumentModal({
    order,
    docType,
    onClose,
}: OrderDocumentModalProps) {
    const printRef = useRef<HTMLDivElement>(null);
    const styleRef = useRef<HTMLStyleElement>(null);

    const isReceipt = docType === "receipt";

    const subtotal = order.items.reduce(
        (sum, item) => sum + Number(item.line_total || 0),
        0
    );

    const totalAmount = Number(order.total_amount || 0);

    // Retrieve available product images.
    const productImages = order.items
        .map((item) => ({
            id: item.id,
            name: item.product_name,
            image: getProductImage(item),
        }))
        .filter(
            (item): item is {
                id: number;
                name: string;
                image: string;
            } => Boolean(item.image)
        );

    const hasMultipleProductImages = productImages.length >= 2;

    const handlePrint = () => {
        if (!printRef.current) return;

        const content = printRef.current.innerHTML;
        const styles = styleRef.current?.innerHTML || "";

        const printWindow = window.open(
            "",
            "_blank",
            "width=900,height=1000"
        );

        if (!printWindow) {
            window.print();
            return;
        }

        printWindow.document.open();

        printWindow.document.write(`
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Awards Central Philippines - ${isReceipt ? "Receipt" : "Quotation"}</title>
                <style>${styles}</style>
            </head>
            <body>
                ${content}
            </body>
            </html>
        `);

        printWindow.document.close();

        printWindow.onload = () => {
            printWindow.focus();

            setTimeout(() => {
                printWindow.print();
            }, 300);
        };
    };

    const handleDownload = () => {
        if (!printRef.current) return;

        const content = printRef.current.innerHTML;
        const styles = styleRef.current?.innerHTML || "";

        const html = `
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Awards Central Philippines - ${isReceipt ? "Receipt" : "Quotation"}</title>
                <style>${styles}</style>
            </head>
            <body>
                ${content}
            </body>
            </html>
        `;

        const blob = new Blob([html], {
            type: "text/html;charset=utf-8",
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = `${isReceipt ? "Receipt" : "Quotation"}-${order.order_number}.html`;

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(url);
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-2 sm:p-4"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >
            <div className="my-4 flex max-h-[95vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">

                {/* MODAL TOOLBAR */}

                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 py-3 sm:px-6">

                    <div>
                        <h2 className="text-sm font-bold text-gray-900">
                            {isReceipt ? "Official Receipt" : "Quotation"}
                        </h2>

                        <p className="text-xs text-gray-500">
                            Order #{order.order_number}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">

                        <Button
                            type="button"
                            onClick={handlePrint}
                            className="rounded-md bg-[#171717] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#C6A15B] hover:text-black"
                        >
                            Print / Save PDF
                        </Button>

                        <Button
                            type="button"
                            onClick={handleDownload}
                            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-100"
                        >
                            Download File
                        </Button>

                        <Button
                            type="button"
                            onClick={onClose}
                            className="rounded-md px-3 py-2 text-sm text-gray-500 hover:bg-gray-100"
                        >
                            ✕
                        </Button>

                    </div>
                </div>

                {/* DOCUMENT PREVIEW */}

                <div className="flex-1 overflow-auto bg-gray-100 p-2 sm:p-5">

                    <style ref={styleRef}>{`
:root {
    --gold: #C6A15B;
    --olive: #777344;
    --gray: #D8D8D8;
    --border: #A5A5A5;
    --text: #242424;
}

* {
    box-sizing: border-box;
}

body {
    margin: 0;
    padding: 24px;
    background: #EEEEEE;
    color: var(--text);
    font-family: Arial, Helvetica, sans-serif;
    font-size: 11px;
}

/* =========================
   A4 DOCUMENT
========================= */

.quotation {
    width: 210mm;
    height: 297mm;
    min-height: 297mm;
    margin: auto;
    padding: 8mm;
    background: #FFFFFF;
    box-shadow: 0 2px 14px rgba(0,0,0,.14);

    display: flex;
    flex-direction: column;
    overflow: hidden;
}

/* =========================
   HEADER
   FIXED AT TOP
========================= */

.quotation-header {
    width: 100%;
    flex-shrink: 0;
    margin-bottom: 4mm;
}

.quotation-header img {
    display: block;
    width: 100%;
    height: auto;
}

/* =========================
   DOCUMENT CONTENT
========================= */

.document-content {
    width: 100%;
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
}

/* =========================
   SECTION HEADERS
========================= */

.section-bar {
    display: grid;
    grid-template-columns: 1fr 1fr;
    background: var(--gray);
    text-align: center;
    font-weight: bold;
    padding: 5px 0;
}

/* =========================
   CLIENT INFORMATION
========================= */

.info-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    border-bottom: 1px solid #BDBDBD;
    flex-shrink: 0;
}

.info-panel {
    padding: 8px 10px 10px;
    min-height: 143px;
}

.info-panel + .info-panel {
    border-left: 1px solid #C7C7C7;
}

.info-panel h2 {
    margin: 0 0 8px;
    text-align: center;
    font-size: 11px;
    text-transform: uppercase;
}

.detail-row {
    display: grid;
    grid-template-columns: 39% 61%;
    gap: 5px;
    margin: 5px 0;
    line-height: 1.25;
}

.detail-row .label {
    text-align: right;
    font-weight: bold;
}

.detail-row .value {
    overflow-wrap: anywhere;
}

/* =========================
   ITEM TABLE
========================= */

.items {
    width: 100%;
    border-collapse: collapse;
    margin-top: 7px;
    table-layout: fixed;
    flex-shrink: 0;
}

.items thead th {
    background: var(--gray);
    padding: 8px 5px;
    text-align: center;
    font-size: 10px;
}

.items tbody td {
    height: 31px;
    padding: 7px 6px;
    border-bottom: 1px solid var(--border);
    vertical-align: middle;
}

.description { width: 39%; }
.size { width: 10%; text-align: center; }
.thickness { width: 12%; text-align: center; }
.quantity { width: 10%; text-align: center; }
.unit { width: 14%; text-align: right; }
.total { width: 15%; text-align: right; }

/* =========================
   BOTTOM SECTION
========================= */

.bottom-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
    margin-top: 18px;
    align-items: start;
    flex-shrink: 0;
}

/* =========================
   PRODUCT IMAGE CONTAINER
========================= */

.product-photo {
    width: 100%;
    height: 125px;
    min-height: 125px;
    max-height: 125px;
    border: 1px dashed #BBBBBB;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #888888;
    text-align: center;
    padding: 8px;
    overflow: hidden;
}

.product-image-list {
    width: 100%;
    height: 100%;
    display: grid;
    grid-template-columns: repeat(
        auto-fit,
        minmax(0, 1fr)
    );
    align-items: center;
    justify-items: center;
    gap: 8px;
    overflow: hidden;
}

.product-image-item {
    width: 100%;
    height: 100%;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    overflow: hidden;
}

.product-image-item img {
    display: block;
    width: 100%;
    height: 85px;
    max-width: 100%;
    object-fit: contain;
}

.product-image-item span {
    width: 100%;
    font-size: 9px;
    line-height: 1.2;
    text-align: center;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

/* Smaller images when there are multiple products */

.product-photo.multiple-images .product-image-item img {
    height: 65px;
}

.product-photo.multiple-images .product-image-item span {
    font-size: 8px;
}

/* =========================
   SUMMARY
========================= */

.summary {
    width: 100%;
    border-collapse: collapse;
}

.summary td {
    padding: 5px 7px;
    background: #E4E4E4;
}

.summary td:first-child {
    text-align: right;
    width: 65%;
}

.summary td:last-child {
    text-align: right;
    font-weight: bold;
}

.summary .grand-total td {
    background: #FFF2A6;
    font-weight: bold;
    border-top: 1px solid #777777;
}

/* =========================
   ADDITIONAL NOTES
========================= */

.notes {
    margin-top: 8px;
    min-height: 78px;
    padding: 8px;
    background: #E4E4E4;
    white-space: pre-wrap;
}

.notes strong {
    display: block;
    margin-bottom: 8px;
}

/* =========================
   FOOTER
   FIXED AT BOTTOM
========================= */

.quotation-footer {
    width: 100%;
    margin-top: auto;
    padding-top: 8px;
    flex-shrink: 0;
    overflow: hidden;
}

.quotation-footer img {
    display: block;
    width: 100%;
    height: auto;
}

/* =========================
   PRINT SETTINGS
========================= */

@page {
    size: A4;
    margin: 0;
}

@media print {
    html,
    body {
        margin: 0;
        padding: 0;
        width: 210mm;
        height: 297mm;
        background: #FFFFFF;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
    }

    .quotation {
        margin: 0;
        width: 210mm;
        height: 297mm;
        min-height: 297mm;
        box-shadow: none;
        page-break-after: avoid;
        break-after: avoid;
    }
}

/* =========================
   MOBILE RESPONSIVENESS
========================= */

@media screen and (max-width: 800px) {
    body {
        padding: 0;
    }

    .quotation {
        width: 100%;
        height: auto;
        min-height: 0;
        padding: 14px;
        overflow: visible;
    }

    .document-content {
        flex: none;
    }

    .detail-row {
        grid-template-columns: 42% 58%;
    }

    .items {
        font-size: 9px;
    }

    .items th,
    .items td {
        padding: 5px 3px;
    }

    .quotation-footer {
        margin-top: 18px;
    }
}
                    `}</style>

                    <div ref={printRef}>

                        <main className="quotation">

                            {/* AWARDS CENTRAL HEADER */}

                            <header className="quotation-header">
                                <img
                                    src="/images/header.jpg"
                                    alt="Awards Central Philippines"
                                />
                            </header>

                            <div className="document-content">

                                {/* CLIENT AND QUOTE INFORMATION */}

                                <div className="section-bar">
                                    <div>Regular Client</div>
                                    <div>Email</div>
                                </div>

                                <section className="info-grid">

                                    {/* CLIENT INFORMATION */}

                                    <div className="info-panel">

                                        <h2>Client Information</h2>


                                        <div className="detail-row">
                                            <div className="label">Client&apos;s Name:</div>
                                            <div className="value">
                                                {order.customer_name || "—"}
                                            </div>
                                        </div>

                                        <div className="detail-row">
                                            <div className="label">Email Address:</div>
                                            <div className="value">
                                                {order.customer_email || "—"}
                                            </div>
                                        </div>

                                        <div className="detail-row">
                                            <div className="label">Contact Number:</div>
                                            <div className="value">
                                                {order.customer_phone || "—"}
                                            </div>
                                        </div>

                                        <div className="detail-row">
                                            <div className="label">Company Address:</div>
                                            <div className="value">
                                                {order.shipping_address || "—"}
                                            </div>
                                        </div>

                                    </div>

                                    {/* QUOTE INFORMATION */}

                                    <div className="info-panel">

                                        <h2>
                                            {isReceipt
                                                ? "Receipt Information"
                                                : "Quote Information"}
                                        </h2>

                                        <div className="detail-row">
                                            <div className="label">Date Issued:</div>
                                            <div className="value">
                                                {formatLongDate(order.created_at)}
                                            </div>
                                        </div>

                                        <div className="detail-row">
                                            <div className="label">Sales Order #:</div>
                                            <div className="value">
                                                {order.order_number}
                                            </div>
                                        </div>

                                        <div className="detail-row">
                                            <div className="label">Project Deadline:</div>
                                            <div className="value">
                                                {formatLongDate(order.preferred_deadline)}
                                            </div>
                                        </div>

                                    </div>

                                </section>

                                {/* ITEM DESCRIPTION TABLE */}

                                <table className="items">

                                    <thead>
                                        <tr>
                                            <th className="description">Item Description</th>
                                            <th className="size">Size</th>
                                            <th className="thickness">Thickness</th>
                                            <th className="quantity">Quantity</th>
                                            <th className="unit">Unit Price</th>
                                            <th className="total">Total</th>
                                        </tr>
                                    </thead>

                                    <tbody>

                                        {order.items.map((item) => (
                                            <tr key={item.id}>

                                                <td>
                                                    {item.product_name}
                                                </td>

                                                <td className="size">
                                                    —
                                                </td>

                                                <td className="thickness">
                                                    —
                                                </td>

                                                <td className="quantity">
                                                    {item.quantity}
                                                </td>

                                                <td className="unit">
                                                    {formatMoney(item.unit_price)}
                                                </td>

                                                <td className="total">
                                                    {formatMoney(item.line_total)}
                                                </td>

                                            </tr>
                                        ))}

                                    </tbody>

                                </table>

                                {/* PRODUCT IMAGE AND SUMMARY */}

                                <section className="bottom-grid">

                                    {/* ACTUAL ORDER PRODUCT IMAGES */}

                                    <div
                                        className={`product-photo ${
                                            hasMultipleProductImages
                                                ? "multiple-images"
                                                : ""
                                        }`}
                                    >
                                        {productImages.length > 0 ? (

                                            <div className="product-image-list">

                                                {productImages.map((item) => (
                                                    <div
                                                        key={item.id}
                                                        className="product-image-item"
                                                    >
                                                        <img
                                                            src={item.image}
                                                            alt={item.name}
                                                        />

                                                    </div>
                                                ))}

                                            </div>

                                        ) : (
                                            <span>
                                                No product image available.
                                            </span>
                                        )}
                                    </div>

                                    {/* QUOTATION SUMMARY */}

                                    <div>

                                        <table className="summary">

                                            <tbody>

                                                <tr>
                                                    <td>Total Amount:</td>
                                                    <td>
                                                        {formatMoney(subtotal)}
                                                    </td>
                                                </tr>

                                                <tr>
                                                    <td>Delivery Fee:</td>
                                                    <td>—</td>
                                                </tr>

                                                <tr>
                                                    <td>Rush Fee:</td>
                                                    <td>—</td>
                                                </tr>

                                                <tr>
                                                    <td>Add 12% VAT:</td>
                                                    <td>—</td>
                                                </tr>

                                                <tr className="grand-total">
                                                    <td>Total Amount Due:</td>
                                                    <td>
                                                        {formatMoney(totalAmount)}
                                                    </td>
                                                </tr>

                                            </tbody>

                                        </table>

                                        {/* ADDITIONAL NOTES */}

                                        <div className="notes">
                                            <strong>Additional Notes:</strong>
                                            {order.order_notes || ""}
                                        </div>

                                    </div>

                                </section>

                            </div>

                            {/* AWARDS CENTRAL FOOTER */}

                            <footer className="quotation-footer">

                                <img
                                    src="/images/footer.jpg"
                                    alt="Awards Central Philippines - Nationwide Delivery and Affiliations"
                                />

                            </footer>

                        </main>

                    </div>
                </div>
            </div>
        </div>
    );
}
