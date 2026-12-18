"use client";
import Button from "@/components/ui/Button";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

import { useCart } from "@/components/storefront/Cart/CartContext";
import { useCustomerAuth } from "@/components/auth/hooks/useCustomerAuth";
import BookArtistModal from "@/components/storefront/Appointments/BookArtistModal";
import OrderDocumentModal from "@/components/orders/OrderDocumentModal";
import { StoreDetailSkeleton } from "@/components/ui/Skeleton";
import { showNotificationModal } from "@/components/ui/NotificationModalProvider";
import { orderService } from "@/services/order.service";
import type { Order, OrderItem } from "@/types/order";

function formatPrice(price: number | string): string {
    return new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP",
        minimumFractionDigits: 2,
    }).format(Number(price) || 0);
}

function HitPayReturnContent() {
    const searchParams = useSearchParams();
    const orderNumber = searchParams.get("order_number") || "";
    const referenceNumber = searchParams.get("reference") || "";
    const hitpayUrlStatus = searchParams.get("status") || "";

    const { clearCart } = useCart();
    const { isAuthenticated, isLoading: authLoading } = useCustomerAuth();

    const [order, setOrder] = useState<Order | null>(null);
    const [simulatedPending, setSimulatedPending] = useState(false);
    const [verifiedOnce, setVerifiedOnce] = useState(false);
    const [processingAction, setProcessingAction] = useState(false);
    const [documentModalType, setDocumentModalType] = useState<
        "quotation" | "receipt" | null
    >(null);
    const [bookingOrderItem, setBookingOrderItem] = useState<OrderItem | null>(
        null
    );
    const [error, setError] = useState("");
    const cartClearedRef = useRef(false);
    const actionLockRef = useRef(false);

    const runVerification = useCallback(
        async (action?: "complete" | "fail") => {
            if (action && actionLockRef.current) return;
            if (!orderNumber) {
                setError("Missing order number in payment return URL.");
                setVerifiedOnce(true);
                return;
            }

            try {
                if (action) {
                    actionLockRef.current = true;
                    setProcessingAction(true);
                }
                setError("");

                const res = await orderService.verifyHitPay({
                    order_number: orderNumber,
                    reference_number: referenceNumber,
                    action,
                });

                setOrder(res.order);
                setSimulatedPending(Boolean(res.simulated_pending));

                if (
                    res.order.payment_status === "completed" &&
                    !cartClearedRef.current
                ) {
                    clearCart();
                    sessionStorage.removeItem("awardscentral_checkout_details");
                    cartClearedRef.current = true;
                    showNotificationModal({
                        tone: "success",
                        title: "Transaction Successful",
                        message: `Your HitPay payment for Order ${res.order.order_number} is confirmed. Your official receipt has been sent to your email.`,
                    });
                }
            } catch (err) {
                setError(
                    err instanceof Error
                        ? err.message
                        : "Unable to verify HitPay payment."
                );
            } finally {
                setVerifiedOnce(true);
                actionLockRef.current = false;
                setProcessingAction(false);
            }
        },
        [orderNumber, referenceNumber, clearCart]
    );

    useEffect(() => {
        if (authLoading || !isAuthenticated) return;
        let cancelled = false;
        (async () => {
            if (!cancelled) {
                await runVerification();
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [authLoading, isAuthenticated, runVerification]);

    const loading = !authLoading && isAuthenticated && !verifiedOnce;

    const handleRetryHitPay = async () => {
        if (!order || actionLockRef.current || processingAction) return;
        actionLockRef.current = true;
        setProcessingAction(true);
        setError("");
        try {
            const res = await orderService.retryPayment(order.order_number);
            if (res.payment_url) {
                window.location.assign(res.payment_url);
                return;
            }
            throw new Error("Unable to generate new HitPay payment link.");
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to retry payment."
            );
            actionLockRef.current = false;
            setProcessingAction(false);
        }
    };

    if (authLoading || loading) {
        return <StoreDetailSkeleton />;
    }

    if (!isAuthenticated) {
        return (
            <main className="flex min-h-[70vh] items-center justify-center bg-[#f8f7f3] px-5">
                <div className="max-w-md rounded-2xl border border-[#ebe7de] bg-white p-8 text-center shadow-sm">
                    <h1 className="text-xl font-semibold text-[#292722]">
                        Sign In Required
                    </h1>
                    <p className="mt-2 text-sm text-[#8d887e]">
                        Please sign in to view and verify your order payment status.
                    </p>
                    <Link
                        href="/"
                        className="mt-6 inline-flex rounded-xl bg-[#171715] px-6 py-3 text-xs font-semibold text-white"
                    >
                        Return Home
                    </Link>
                </div>
            </main>
        );
    }

    if (error && !order) {
        return (
            <main className="flex min-h-[70vh] items-center justify-center bg-[#f8f7f3] px-5">
                <div className="max-w-md rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
                    <h1 className="text-xl font-semibold text-red-700">
                        Verification Issue
                    </h1>
                    <p className="mt-2 text-sm text-[#666]">{error}</p>
                    <div className="mt-6 flex justify-center gap-3">
                        <Link
                            href="/account?tab=orders"
                            className="rounded-xl bg-[#171715] px-5 py-3 text-xs font-semibold text-white"
                        >
                            View My Orders
                        </Link>
                    </div>
                </div>
            </main>
        );
    }

    // Direct Proceed Payment Screen (used when HitPay API is not configured)
    if (simulatedPending && order) {
        return (
            <main className="min-h-screen bg-[#f8f7f3] px-5 py-14">
                <div className="mx-auto max-w-lg overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-white shadow-lg">
                    <div className="border-b border-[#D4AF37]/25 bg-[#111110] px-7 py-5 text-white">
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E6C77E]">
                            Order Payment Confirmation
                        </p>
                        <h1 className="mt-1 font-serif text-2xl font-medium text-white">
                            Awards Central Checkout
                        </h1>
                    </div>

                    <div className="p-7">
                        <div className="mb-6 rounded-xl border border-[#ebe7de] bg-[#faf9f6] p-4 text-sm">
                            <div className="flex justify-between py-1">
                                <span className="text-[#777168]">Order Number</span>
                                <span className="font-semibold text-[#292722]">
                                    {order.order_number}
                                </span>
                            </div>
                            <div className="flex justify-between py-1">
                                <span className="text-[#777168]">Reference</span>
                                <span className="font-mono text-xs text-[#555]">
                                    {referenceNumber || order.latest_payment?.reference_number}
                                </span>
                            </div>
                            <div className="mt-2 flex justify-between border-t border-[#e5dfd2] pt-3">
                                <span className="font-semibold text-[#292722]">
                                    Amount Due
                                </span>
                                <span className="text-lg font-bold text-[#987537]">
                                    {formatPrice(order.total_amount)}
                                </span>
                            </div>
                        </div>

                        {error && (
                            <p className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-600">
                                {error}
                            </p>
                        )}

                        <Button
                            type="button"
                            disabled={processingAction}
                            onClick={() => void runVerification("complete")}
                            className="w-full rounded-xl bg-gradient-to-r from-[#C6A15B] to-[#E6C77E] px-5 py-4 text-sm font-bold uppercase tracking-wider text-[#171717] shadow-sm transition hover:from-[#D4AF37] hover:to-[#F0D58F] disabled:opacity-60"
                        >
                            {processingAction ? "Processing..." : "Proceed"}
                        </Button>
                    </div>
                </div>
            </main>
        );
    }

    const isPaid = order?.payment_status === "completed";
    const customizableItems =
        order?.items.filter((item) => item.is_customizable || item.product_glb) ||
        [];


    return (
        <main className="min-h-screen bg-[#f8f7f3] px-5 py-12 sm:px-8">
            <div className="mx-auto max-w-3xl space-y-6">
                {/* PAYMENT STATUS CARD */}
                <section className="rounded-2xl border border-[#ebe7de] bg-white p-7 shadow-sm sm:p-9">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <span
                                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                                    isPaid
                                        ? "bg-emerald-50 text-emerald-700"
                                        : hitpayUrlStatus === "canceled" ||
                                            order?.payment_status === "failed"
                                          ? "bg-red-50 text-red-700"
                                          : "bg-amber-50 text-amber-700"
                                }`}
                            >
                                {isPaid
                                    ? "✓ HitPay Payment Confirmed"
                                    : order?.payment_status === "failed"
                                      ? "Payment Failed"
                                      : "Payment Pending"}
                            </span>

                            <h1 className="mt-3 text-2xl font-semibold text-[#292722]">
                                {isPaid
                                    ? "Thank You! Your Order Is Paid"
                                    : "Payment Not Completed Yet"}
                            </h1>

                            <p className="mt-1 text-sm text-[#8d887e]">
                                Order Number:{" "}
                                <span className="font-semibold text-[#292722]">
                                    {order?.order_number}
                                </span>
                            </p>
                        </div>

                        <div className="text-right">
                            <p className="text-xs uppercase tracking-wider text-[#99938a]">
                                Total Paid
                            </p>
                            <p className="mt-1 text-2xl font-bold text-[#292722]">
                                {formatPrice(order?.total_amount || 0)}
                            </p>
                        </div>
                    </div>

                    {order && (
                        <div className="mt-6 grid grid-cols-1 gap-4 rounded-xl border border-[#eeeae2] bg-[#faf9f6] p-4 text-xs sm:grid-cols-3">
                            <div>
                                <p className="uppercase tracking-wider text-[#99938a]">
                                    Payment Status
                                </p>
                                <p className="mt-1 font-semibold capitalize text-[#292722]">
                                    {order.payment_status}
                                </p>
                            </div>
                            <div>
                                <p className="uppercase tracking-wider text-[#99938a]">
                                    Admin Validation
                                </p>
                                <p className="mt-1 font-semibold capitalize text-[#a27b31]">
                                    {order.validation_status === "pending"
                                        ? "Pending Admin Validation"
                                        : order.validation_status}
                                </p>
                            </div>
                            <div>
                                <p className="uppercase tracking-wider text-[#99938a]">
                                    Target Deadline
                                </p>
                                <p className="mt-1 font-semibold text-[#292722]">
                                    {order.preferred_deadline}
                                </p>
                            </div>
                        </div>
                    )}

                    {error && (
                        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                            {error}
                        </div>
                    )}

                    {order && (
                        <div className="mt-5 flex flex-wrap gap-3">
                            <Button
                                type="button"
                                onClick={() =>
                                    setDocumentModalType("quotation")
                                }
                                className="rounded-xl border border-[#C6A15B] bg-[#FAF6EC] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#8B6A29] transition hover:bg-[#171715] hover:text-[#E6C77E]"
                            >
                                Save as Quotation
                            </Button>
                            {isPaid && (
                                <Button
                                    type="button"
                                    onClick={() =>
                                        setDocumentModalType("receipt")
                                    }
                                    className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-emerald-800 transition hover:bg-emerald-700 hover:text-white"
                                >
                                    View Official Receipt
                                    {order.receipt_number
                                        ? ` (${order.receipt_number})`
                                        : ""}
                                </Button>
                            )}
                        </div>
                    )}

                    {!isPaid && order && (
                        <div className="mt-6 flex flex-wrap gap-3">
                            <Button
                                type="button"
                                disabled={processingAction}
                                onClick={handleRetryHitPay}
                                className="rounded-xl bg-[#00296b] px-6 py-3 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-[#001d4d] disabled:opacity-60"
                            >
                                {processingAction
                                    ? "Redirecting..."
                                    : "Retry HitPay Payment"}
                            </Button>
                            <Button
                                type="button"
                                disabled={processingAction}
                                onClick={() => void runVerification()}
                                className="rounded-xl border border-[#ded8cb] px-5 py-3 text-xs font-semibold text-[#292722]"
                            >
                                Re-check Status
                            </Button>
                        </div>
                    )}
                </section>

                {/* UNLOCKED CUSTOMIZATION SECTION */}
                {isPaid && customizableItems.length > 0 && (
                    <section className="rounded-2xl border border-[#e6d7b7] bg-white p-7 shadow-sm">
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a27b31]">
                                    Unlocked After Payment
                                </p>
                                <h2 className="mt-1 text-xl font-semibold text-[#292722]">
                                    Customize Your Products
                                </h2>
                                <p className="mt-1 text-sm text-[#777168]">
                                    Your payment is complete. Launch the 3D customizer below to personalize your award. Artist appointments are booked for the entire order.
                                </p>
                            </div>
                        </div>

                        <div className="mt-5 space-y-3">
                            {customizableItems.map((item) => (
                                <div
                                    key={item.id}
                                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#eeeae2] bg-[#faf9f6] p-4"
                                >
                                    <div>
                                        <p className="text-sm font-semibold text-[#292722]">
                                            {item.product_name}
                                        </p>
                                        <p className="mt-0.5 text-xs text-[#8d887e]">
                                            Qty: {item.quantity} ·{" "}
                                            {formatPrice(item.line_total)}
                                        </p>
                                    </div>

                                    <Link
                                        href={`/customize/${item.product}?order_item=${item.id}`}
                                        className="rounded-xl bg-[#171715] px-5 py-3 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-[#a27b31]"
                                    >
                                        Customize & Book Artist →
                                    </Link>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {isPaid && order && order.items.length > 0 && (
                    <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e6d7b7] bg-white p-7 shadow-sm">
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a27b31]">Online Artist Consultation</p>
                            <h2 className="mt-1 text-xl font-semibold text-[#292722]">Artist Appointment for This Order</h2>
                            <p className="mt-1 text-sm text-[#777168]">Book one appointment to discuss any products in this order.</p>
                        </div>
                        {order.appointments.length > 0 ? <span className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-xs font-semibold text-emerald-800">Appointment scheduled</span> : <Button type="button" onClick={() => setBookingOrderItem(order.items[0])} className="rounded-xl bg-gradient-to-r from-[#C6A15B] to-[#E6C77E] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#171717] shadow-sm transition hover:from-[#D4AF37] hover:to-[#F0D58F]">Book an Artist</Button>}
                    </section>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                        href="/account?tab=orders"
                        className="rounded-xl border border-[#ded8cb] bg-white px-5 py-3 text-xs font-semibold text-[#292722] transition hover:border-[#a27b31]"
                    >
                        View My Orders & Appointments
                    </Link>
                    <Link
                        href="/products"
                        className="rounded-xl bg-[#171715] px-5 py-3 text-xs font-semibold text-white transition hover:bg-[#a27b31]"
                    >
                        Continue Browsing
                    </Link>
                </div>
            </div>

            {order && documentModalType && (
                <OrderDocumentModal
                    order={order}
                    docType={documentModalType}
                    onClose={() => setDocumentModalType(null)}
                />
            )}

            {bookingOrderItem && (
                <BookArtistModal
                    isOpen={Boolean(bookingOrderItem)}
                    onClose={() => setBookingOrderItem(null)}
                    orderItem={bookingOrderItem}
                    existingAppointments={bookingOrderItem.order_appointments || []}
                    onAppointmentCreated={() => runVerification()}
                />
            )}
        </main>
    );
}

export default function HitPayReturnPage() {
    return (
        <Suspense
            fallback={
                <main className="flex min-h-[70vh] items-center justify-center bg-[#f8f7f3]">
                    <p className="text-sm text-[#8d887e]">
                        Loading payment status...
                    </p>
                </main>
            }
        >
            <HitPayReturnContent />
        </Suspense>
    );
}
