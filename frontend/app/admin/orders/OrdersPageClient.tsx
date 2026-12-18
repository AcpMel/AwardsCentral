"use client";
import Button from "@/components/ui/Button";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

import { useRBACPermissions } from "../hooks/useRBACPermissions";
import OrderDocumentModal from "@/components/orders/OrderDocumentModal";
import OrderReceiptModal from "@/components/orders/OrderReceiptModal";
import { AdminPageSkeleton, TableSkeleton } from "@/components/ui/Skeleton";
import ExportCsvButton from "@/components/admin/ExportCsvButton";
import AdminPageActions from "@/components/admin/AdminPageActions";
import AdminTablePagination from "@/components/admin/AdminTablePagination";
import { showNotificationModal } from "@/components/ui/NotificationModalProvider";
import { resolveMediaUrl } from "@/lib/mediaUrl";
import { orderService } from "@/services/order.service";
import type { Order } from "@/types/order";

function formatPrice(price: number | string): string {
    return new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP",
        minimumFractionDigits: 2,
    }).format(Number(price) || 0);
}

function formatDateTime(value?: string | null): string {
    if (!value) return "—";
    return new Date(value).toLocaleString("en-PH", {
        dateStyle: "medium",
        timeStyle: "short",
    });
}

function Badge({
    label,
    tone,
}: {
    label: string;
    tone: "green" | "amber" | "red" | "blue" | "slate";
}) {
    const styles: Record<typeof tone, string> = {
        green: "bg-emerald-50 text-emerald-700 border-emerald-200",
        amber: "bg-amber-50 text-amber-700 border-amber-200",
        red: "bg-red-50 text-red-700 border-red-200",
        blue: "bg-blue-50 text-blue-700 border-blue-200",
        slate: "bg-slate-100 text-slate-700 border-slate-200",
    };

    return (
        <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${styles[tone]}`}
        >
            {label}
        </span>
    );
}

type OrdersView = "orders" | "validation";
const ADMIN_PAGE_SIZE = 10;

export default function AdminOrdersPage({
    view = "orders",
}: {
    view?: OrdersView;
}) {
    const { hasPermission, loading: permissionsLoading } = useRBACPermissions();

    const canValidateOrders =
        hasPermission("orders.validate") || hasPermission("orders.manage");
    const canViewOrders =
        hasPermission("orders.view") ||
        hasPermission("orders.manage") ||
        canValidateOrders;
    const canManageOrders =
        hasPermission("orders.manage") || hasPermission("orders.validate");
    const canVerifyHitPay =
        hasPermission("orders.verify_hitpay") ||
        hasPermission("orders.validate");

    const [orders, setOrders] = useState<Order[]>([]);
    const [ordersCount, setOrdersCount] = useState(0);
    const [orderPage, setOrderPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [bannerMessage, setBannerMessage] = useState("");

    // Order Filters
    const [orderSearch, setOrderSearch] = useState("");
    const [debouncedOrderSearch, setDebouncedOrderSearch] = useState("");
    const [paymentFilter, setPaymentFilter] = useState("");
    const [validationFilter, setValidationFilter] = useState(view === "validation" ? "pending" : "");
    const [statusFilter, setStatusFilter] = useState("");

    // Order Modal State
    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
    const [orderDocType, setOrderDocType] = useState<"quotation" | null>(null);
    const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
    const [validationNotes, setValidationNotes] = useState("");
    const [orderStatusDraft, setOrderStatusDraft] =
        useState<Order["status"]>("paid");
    const [savingOrder, setSavingOrder] = useState(false);

    const actionLockRef = useRef(false);

    useEffect(() => {
        const timer = window.setTimeout(() => setDebouncedOrderSearch(orderSearch.trim()), 300);
        return () => window.clearTimeout(timer);
    }, [orderSearch]);

    const fetchAllData = useCallback(async () => {
        if (!canViewOrders) {
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            const ordersData = await orderService.adminGetOrders({
                search: debouncedOrderSearch,
                payment_status: view === "validation" ? "completed" : paymentFilter,
                validation_status: view === "validation" ? validationFilter : "",
                status: view === "orders" ? statusFilter : "",
                page: orderPage,
                page_size: ADMIN_PAGE_SIZE,
            });

            setOrders(ordersData.results);
            setOrdersCount(ordersData.count);
            setError("");
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load orders."
            );
        } finally {
            setLoading(false);
        }
    }, [
        canViewOrders,
        view,
        debouncedOrderSearch,
        paymentFilter,
        validationFilter,
        statusFilter,
        orderPage,
    ]);

    const loadAllData = useCallback(async () => {
        setLoading(true);
        setError("");
        await fetchAllData();
    }, [fetchAllData]);

    useEffect(() => {
        if (permissionsLoading) return;
        let cancelled = false;
        (async () => {
            if (!cancelled) {
                await fetchAllData();
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [permissionsLoading, fetchAllData]);

    const stats = useMemo(() => {
        const totalOrders = ordersCount;
        const completedOrders = orders.filter((o) => o.status === "completed").length;
        const paidPendingValidation = orders.filter(
            (o) =>
                o.payment_status === "completed" &&
                o.validation_status === "pending"
        ).length;
        const validatedOrders = orders.filter(
            (o) => o.validation_status === "approved"
        ).length;
        const paidRevenue = orders
            .filter((o) => o.payment_status === "completed")
            .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

        return {
            totalOrders,
            completedOrders,
            paidPendingValidation,
            validatedOrders,
            paidRevenue,
        };
    }, [orders, ordersCount]);

    const openOrderModal = (order: Order) => {
        setSelectedOrder(order);
        setValidationNotes(order.validation_notes || "");
        setOrderStatusDraft(order.status);
    };

    const handleValidateOrder = async (
        decision: "approved" | "rejected" | "pending"
    ) => {
        if (!selectedOrder || actionLockRef.current || savingOrder) return;
        actionLockRef.current = true;
        setSavingOrder(true);
        setError("");
        setBannerMessage("");

        try {
            const res = await orderService.adminValidateOrder(
                selectedOrder.id,
                {
                    validation_status: decision,
                    validation_notes: validationNotes,
                }
            );
            setSelectedOrder(res.order);
            setOrderStatusDraft(res.order.status);
            const validationMsg = `Order ${res.order.order_number} marked as ${decision}.`;
            setBannerMessage(validationMsg);
            showNotificationModal({
                tone: "success",
                title: "Order Validation Updated",
                message: validationMsg,
            });
            await loadAllData();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Failed to validate order."
            );
        } finally {
            actionLockRef.current = false;
            setSavingOrder(false);
        }
    };

    const handleUpdateOrderStatus = async () => {
        if (!selectedOrder || actionLockRef.current || savingOrder) return;
        actionLockRef.current = true;
        setSavingOrder(true);
        setError("");
        setBannerMessage("");

        try {
            const res = await orderService.adminUpdateOrderStatus(
                selectedOrder.id,
                orderStatusDraft
            );
            setSelectedOrder(res.order);
            const statusMsg = `Order ${res.order.order_number} status updated to ${res.order.status.replaceAll("_", " ")}.`;
            setBannerMessage(statusMsg);
            showNotificationModal({
                tone: "success",
                title: "Order Status Updated",
                message: statusMsg,
            });
            await loadAllData();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Failed to update order status."
            );
        } finally {
            actionLockRef.current = false;
            setSavingOrder(false);
        }
    };

    const handleVerifyHitPay = async () => {
        if (!selectedOrder || actionLockRef.current || savingOrder) return;
        actionLockRef.current = true;
        setSavingOrder(true);
        setError("");
        setBannerMessage("");

        try {
            const res = await orderService.adminVerifyHitPay(selectedOrder.id);
            setSelectedOrder(res.order);
            setBannerMessage(res.message);
            showNotificationModal({
                tone: "success",
                title: "HitPay Verification Complete",
                message: res.message,
            });
            await loadAllData();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Failed to verify HitPay status."
            );
        } finally {
            actionLockRef.current = false;
            setSavingOrder(false);
        }
    };

    if (permissionsLoading) {
        return <AdminPageSkeleton statsCount={4} rows={5} />;
    }

    if (!canViewOrders) {
        return (
            <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
                <h2 className="text-lg font-bold text-gray-900">
                    Access Denied
                </h2>
                <p className="mt-2 text-sm text-gray-500">
                    {view === "validation"
                        ? "You need orders.validate or orders.manage permission to review paid orders."
                        : "You need the orders.view permission to view orders."}
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <header className="flex flex-col gap-5 border-b border-gray-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#a17a2b]">Sales &amp; fulfillment</p>
                    <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-950">{view === "validation" ? "Order Validation" : "Orders"}</h1>
                    <p className="mt-1 max-w-2xl text-sm leading-6 text-gray-500">
                        {view === "validation"
                            ? "Review paid orders and record validation decisions."
                            : "Track payment and fulfillment status across customer orders."}
                    </p>
                </div>
                <AdminPageActions>
                    <ExportCsvButton filename={view === "validation" ? "order-validation" : "orders"} rows={orders} columns={[
                        { header: "Order number", value: (order) => order.order_number },
                        { header: "Customer", value: (order) => order.customer_name },
                        { header: "Email", value: (order) => order.customer_email },
                        { header: "Total", value: (order) => order.total_amount },
                        { header: "Currency", value: (order) => order.currency },
                        { header: "Payment status", value: (order) => order.payment_status },
                        { header: "Validation status", value: (order) => order.validation_status },
                        { header: "Order status", value: (order) => order.status },
                        { header: "Created", value: (order) => formatDateTime(order.created_at) },
                    ]} />
                    <Button type="button" onClick={() => void loadAllData()} className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:border-amber-300 hover:bg-amber-50">Refresh</Button>
                </AdminPageActions>
            </header>

            <nav aria-label="Order sections" className="flex gap-1 border-b border-gray-200">
                <Link href="/admin/orders" aria-current={view === "orders" ? "page" : undefined} className={`border-b-2 px-3 py-2.5 text-xs font-medium transition ${view === "orders" ? "border-[#d8b45c] text-[#e5c77d]" : "border-transparent text-gray-500 hover:text-gray-200"}`}>
                    Orders
                </Link>
                {(canValidateOrders || hasPermission("orders.view")) && (
                    <Link href="/admin/orders/validation" aria-current={view === "validation" ? "page" : undefined} className={`border-b-2 px-3 py-2.5 text-xs font-medium transition ${view === "validation" ? "border-[#d8b45c] text-[#e5c77d]" : "border-transparent text-gray-500 hover:text-gray-200"}`}>
                        Validation queue
                    </Link>
                )}
            </nav>

            {/* STATS */}
            <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${view === "orders" ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
                <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                        {view === "validation" ? "Orders in view" : "Total Orders"}
                    </p>
                    <p className="mt-2 text-2xl font-bold text-gray-900">
                        {stats.totalOrders}
                    </p>
                </div>
                {view === "validation" && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                        Paid · Pending Validation
                    </p>
                    <p className="mt-2 text-2xl font-bold text-amber-900">
                        {stats.paidPendingValidation}
                    </p>
                </div>
                )}
                {view === "orders" && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                        Paid Revenue (HitPay)
                    </p>
                    <p className="mt-2 text-2xl font-bold text-emerald-900">
                        {formatPrice(stats.paidRevenue)}
                    </p>
                </div>
                )}
                {view === "validation" && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                        Validated Orders
                    </p>
                    <p className="mt-2 text-2xl font-bold text-blue-900">
                        {stats.validatedOrders}
                    </p>
                </div>
                )}
            </div>

            {bannerMessage && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    {bannerMessage}
                </div>
            )}

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {/* ORDERS */}
            <section className="space-y-4">
                    <div className={`admin-filter-bar grid grid-cols-1 gap-3 rounded-xl border border-gray-200 bg-white p-4 ${view === "orders" ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2"}`}>
                        <input
                            type="text"
                            value={orderSearch}
                            onChange={(e) => { setOrderSearch(e.target.value); setOrderPage(1); }}
                            placeholder="Search order #, customer, email..."
                            className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#D4AF37]"
                        />
                        {view === "orders" ? (
                            <>
                                <select value={paymentFilter} onChange={(e) => { setPaymentFilter(e.target.value); setOrderPage(1); }} className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none">
                                    <option value="">All payment statuses</option>
                                    <option value="completed">Paid</option>
                                    <option value="pending">Pending</option>
                                    <option value="failed">Failed</option>
                                </select>
                                <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setOrderPage(1); }} className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none">
                                    <option value="">All order statuses</option>
                                    <option value="pending_payment">Pending payment</option>
                                    <option value="paid">Paid</option>
                                    <option value="validated">Validated</option>
                                    <option value="in_production">In production</option>
                                    <option value="completed">Completed</option>
                                    <option value="cancelled">Cancelled</option>
                                </select>
                            </>
                        ) : (
                            <select value={validationFilter} onChange={(e) => { setValidationFilter(e.target.value); setOrderPage(1); }} className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none">
                                <option value="pending">Needs review</option>
                                <option value="approved">Approved</option>
                                <option value="rejected">Rejected</option>
                                <option value="">All validation statuses</option>
                            </select>
                        )}
                        <Button
                            type="button"
                            onClick={() => {
                                setOrderSearch("");
                                setOrderPage(1);
                                if (view === "orders") {
                                    setPaymentFilter("");
                                    setStatusFilter("");
                                } else {
                                    setValidationFilter("");
                                }
                            }}
                            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
                        >
                            Clear filters
                        </Button>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                        <div className="overflow-x-auto">
                            <table className="admin-data-table min-w-full divide-y divide-gray-200 text-sm">
                                <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                                    <tr>
                                        <th className="px-4 py-3.5">Order</th>
                                        <th className="px-4 py-3.5">Customer</th>
                                        <th className="px-4 py-3.5">Total</th>
                                        {view === "orders" ? (
                                            <>
                                                <th className="px-4 py-3.5">Payment</th>
                                                <th className="px-4 py-3.5">Order status</th>
                                            </>
                                        ) : (
                                            <th className="px-4 py-3.5">Validation status</th>
                                        )}
                                        <th className="px-4 py-3.5 text-right">
                                            Action
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {loading ? (
                                        <tr>
                                            <td colSpan={view === "orders" ? 6 : 5}>
                                                <TableSkeleton rows={5} columns={view === "orders" ? 6 : 5} />
                                            </td>
                                        </tr>
                                    ) : orders.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={view === "orders" ? 6 : 5}
                                                className="px-4 py-10 text-center text-gray-500"
                                            >
                                                No orders match your filters.
                                            </td>
                                        </tr>
                                    ) : (
                                        orders.map((order) => (
                                            <tr
                                                key={order.id}
                                                className="hover:bg-gray-50"
                                            >
                                                <td className="px-4 py-3.5">
                                                    <p className="font-semibold text-gray-900">
                                                        {order.order_number}
                                                    </p>
                                                    <p className="text-xs text-gray-400">
                                                        Deadline:{" "}
                                                        {
                                                            order.preferred_deadline
                                                        }
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="font-medium text-gray-800">
                                                        {order.customer_name}
                                                    </p>
                                                    <p className="text-xs text-gray-500">
                                                        {order.customer_email}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3.5 font-semibold text-gray-900">
                                                    {formatPrice(
                                                        order.total_amount
                                                    )}
                                                    <p className="text-xs font-normal text-gray-400">
                                                        {order.items.length}{" "}
                                                        item(s)
                                                    </p>
                                                </td>
                                                {view === "orders" && (
                                                <td className="px-4 py-3.5">
                                                    <Badge
                                                        label={
                                                            order.payment_status
                                                        }
                                                        tone={
                                                            order.payment_status ===
                                                            "completed"
                                                                ? "green"
                                                                : order.payment_status ===
                                                                    "failed"
                                                                  ? "red"
                                                                  : "amber"
                                                        }
                                                    />
                                                    {order.latest_payment && (
                                                        <p className="mt-1 font-mono text-[11px] text-gray-500">
                                                            {order
                                                                .latest_payment
                                                                .payment_method ||
                                                                order
                                                                    .latest_payment
                                                                    .reference_number}
                                                        </p>
                                                    )}
                                                </td>
                                                )}
                                                {view === "validation" && (
                                                <td className="px-4 py-3.5">
                                                    <Badge
                                                        label={
                                                            order.validation_status
                                                        }
                                                        tone={
                                                            order.validation_status ===
                                                            "approved"
                                                                ? "green"
                                                                : order.validation_status ===
                                                                    "rejected"
                                                                  ? "red"
                                                                  : "amber"
                                                        }
                                                    />
                                                </td>
                                                )}
                                                {view === "orders" && (
                                                <td className="px-4 py-3.5">
                                                    <Badge
                                                        label={order.status === "completed" ? "Completed" : order.status.replaceAll("_", " ")}
                                                        tone={
                                                            order.status ===
                                                            "completed"
                                                                ? "green"
                                                                : order.status ===
                                                                    "cancelled"
                                                                  ? "red"
                                                                  : "blue"
                                                        }
                                                    />
                                                </td>
                                                )}
                                                <td className="px-4 py-3.5 text-right">
                                                    <Button
                                                        type="button"
                                                        onClick={() =>
                                                            openOrderModal(
                                                                order
                                                            )
                                                        }
                                                        className="rounded-lg bg-[#171717] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#D4AF37] hover:text-black"
                                                    >
                                                        {view === "validation" ? "Review validation" : "View order"}
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <AdminTablePagination
                            page={orderPage}
                            pageSize={ADMIN_PAGE_SIZE}
                            totalItems={ordersCount}
                            onPageChange={setOrderPage}
                        />
                    </div>
                </section>

            {/* ORDER INSPECT & VALIDATION MODAL */}
            {selectedOrder && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4">
                    <div className="my-8 w-full max-w-3xl rounded-2xl bg-white p-6 shadow-xl">
                        <div className="flex items-start justify-between border-b border-gray-200 pb-4">
                            <div>
                                <h2 className="text-xl font-bold text-gray-900">
                                    Order {selectedOrder.order_number}
                                </h2>
                                <p className="mt-1 text-xs text-gray-500">
                                    Created{" "}
                                    {formatDateTime(selectedOrder.created_at)} ·
                                    Target Deadline:{" "}
                                    {selectedOrder.preferred_deadline}
                                </p>
                            </div>
                            <Button
                                type="button"
                                onClick={() => setSelectedOrder(null)}
                                className="rounded-lg px-3 py-1 text-sm text-gray-500 hover:bg-gray-100"
                            >
                                ✕
                            </Button>
                        </div>

                        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                            {/* CUSTOMER DETAILS */}
                            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs">
                                <p className="font-bold uppercase tracking-wider text-gray-500">
                                    Customer Info
                                </p>
                                <p className="mt-2 text-sm font-semibold text-gray-900">
                                    {selectedOrder.customer_name}
                                </p>
                                <p className="text-gray-600">
                                    {selectedOrder.customer_email}
                                </p>
                                {selectedOrder.customer_phone && (
                                    <p className="text-gray-600">
                                        {selectedOrder.customer_phone}
                                    </p>
                                )}
                                {selectedOrder.shipping_address && (
                                    <p className="mt-2 text-gray-600">
                                        Address:{" "}
                                        {selectedOrder.shipping_address}
                                    </p>
                                )}
                                {selectedOrder.order_notes && (
                                    <p className="mt-2 text-gray-600">
                                        Notes: {selectedOrder.order_notes}
                                    </p>
                                )}
                            </div>

                            {/* HITPAY PAYMENT DETAILS */}
                            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs">
                                <div className="flex items-center justify-between">
                                    <p className="font-bold uppercase tracking-wider text-gray-500">
                                        HitPay Payment
                                    </p>
                                    <Badge
                                        label={selectedOrder.payment_status}
                                        tone={
                                            selectedOrder.payment_status ===
                                            "completed"
                                                ? "green"
                                                : selectedOrder.payment_status ===
                                                    "failed"
                                                  ? "red"
                                                  : "amber"
                                        }
                                    />
                                </div>

                                <p className="mt-2 text-lg font-bold text-gray-900">
                                    {formatPrice(selectedOrder.total_amount)}
                                </p>

                                {selectedOrder.latest_payment ? (
                                    <div className="mt-2 space-y-1 text-gray-600">
                                        <p>
                                            Ref:{" "}
                                            <span className="font-mono">
                                                {
                                                    selectedOrder.latest_payment
                                                        .reference_number
                                                }
                                            </span>
                                        </p>
                                        {selectedOrder.latest_payment
                                            .hitpay_payment_request_id && (
                                            <p>
                                                HitPay Req:{" "}
                                                <span className="font-mono">
                                                    {
                                                        selectedOrder
                                                            .latest_payment
                                                            .hitpay_payment_request_id
                                                    }
                                                </span>
                                            </p>
                                        )}
                                        <p>
                                            Method:{" "}
                                            {selectedOrder.latest_payment
                                                .payment_method || "HitPay"}
                                        </p>
                                        <p>
                                            Paid At:{" "}
                                            {formatDateTime(
                                                selectedOrder.paid_at
                                            )}
                                        </p>
                                        {selectedOrder.receipt_number && (
                                            <p>
                                                Receipt #:{" "}
                                                <span className="font-mono font-semibold text-emerald-700">
                                                    {
                                                        selectedOrder.receipt_number
                                                    }
                                                </span>
                                            </p>
                                        )}
                                    </div>
                                ) : (
                                    <p className="mt-2 text-gray-500">
                                        No HitPay record.
                                    </p>
                                )}

                                <div className="mt-3 flex flex-wrap gap-2">
                                    {canVerifyHitPay &&
                                        selectedOrder.latest_payment
                                            ?.hitpay_payment_request_id && (
                                        <Button
                                            type="button"
                                            disabled={savingOrder}
                                            onClick={() => void handleVerifyHitPay()}
                                            className="rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-50"
                                        >
                                            Re-verify with HitPay API
                                        </Button>
                                    )}
                                    {selectedOrder.payment_status ===
                                        "completed" && (
                                        <Button
                                            type="button"
                                            onClick={() =>
                                                setReceiptOrder(selectedOrder)
                                            }
                                            className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                                        >
                                            View Receipt
                                        </Button>
                                    )}
                                    <Button
                                        type="button"
                                        onClick={() =>
                                            setOrderDocType("quotation")
                                        }
                                        className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                                    >
                                        View Quotation
                                    </Button>
                                </div>
                            </div>
                        </div>

                        {/* ORDER ITEMS & CUSTOMIZATIONS */}
                        <div className="mt-5">
                            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-500">
                                Order Items & Customizations
                            </h3>
                            <div className="divide-y divide-gray-200 rounded-xl border border-gray-200">
                                {selectedOrder.items.map((item) => (
                                    <div key={item.id} className="p-3.5 text-xs">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <p className="text-sm font-semibold text-gray-900">
                                                    {item.product_name}
                                                </p>
                                                <p className="text-gray-500">
                                                    Qty {item.quantity} ×{" "}
                                                    {formatPrice(
                                                        item.unit_price
                                                    )}
                                                </p>
                                            </div>
                                            <p className="text-sm font-bold text-gray-900">
                                                {formatPrice(item.line_total)}
                                            </p>
                                        </div>

                                        {item.customizations.length > 0 && (
                                            <div className="mt-2 rounded-lg bg-amber-50/70 p-2.5 text-amber-950">
                                                <p className="font-semibold">
                                                    Saved Customization:{" "}
                                                    {
                                                        item.customizations[0]
                                                            .customization_name
                                                    }{" "}
                                                    (
                                                    {
                                                        item.customizations[0]
                                                            .status
                                                    }
                                                    )
                                                </p>
                                                {item.customizations[0]
                                                    .preview_image && (
                                                    <div className="mt-2 flex flex-wrap items-center gap-3">
                                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                                        <img
                                                            src={
                                                                item
                                                                    .customizations[0]
                                                                    .preview_image
                                                            }
                                                            alt={
                                                                item
                                                                    .customizations[0]
                                                                    .customization_name ||
                                                                "Customization preview"
                                                            }
                                                            className="h-20 w-20 rounded-md border border-amber-200 bg-white object-contain"
                                                        />
                                                        <div className="flex flex-col gap-1 text-[11px]">
                                                            <a
                                                                href={
                                                                    item
                                                                        .customizations[0]
                                                                        .preview_image
                                                                }
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="font-semibold text-[#9a7622] hover:underline"
                                                            >
                                                                Open Full Image →
                                                            </a>
                                                            <a
                                                                href={
                                                                    item
                                                                        .customizations[0]
                                                                        .preview_image
                                                                }
                                                                download
                                                                className="font-semibold text-gray-700 hover:underline"
                                                            >
                                                                Download PNG
                                                            </a>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {item.appointments.length > 0 && (
                                            <div className="mt-2 rounded-lg bg-blue-50/70 p-2.5 text-blue-950">
                                                {item.appointments.map((a) => (
                                                    <p key={a.id}>
                                                        Appointment:{" "}
                                                        <strong>
                                                            {a.project_title}
                                                        </strong>{" "}
                                                        ({a.preferred_date}{" "}
                                                        {a.preferred_time_slot})
                                                        — Artist:{" "}
                                                        <strong>
                                                            {a.artist_details
                                                                ?.name ||
                                                                "Unassigned"}
                                                        </strong>
                                                    </p>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* UPLOADED NAMELIST & LOGO ATTACHMENTS */}
                        {selectedOrder.attachments &&
                            selectedOrder.attachments.length > 0 && (
                                <div className="mt-5">
                                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-500">
                                        Namelist &amp; Logo Attachments
                                    </h3>
                                    <div className="space-y-2 rounded-xl border border-gray-200 bg-gray-50 p-3.5 text-xs">
                                        {selectedOrder.attachments.map(
                                            (att) => {
                                                const fileUrl =
                                                    resolveMediaUrl(att.file) ||
                                                    att.file;
                                                return (
                                                    <div
                                                        key={att.id}
                                                        className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2"
                                                    >
                                                        <div className="flex min-w-0 items-center gap-2">
                                                            <span
                                                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                                                    att.attachment_type ===
                                                                    "namelist"
                                                                        ? "bg-blue-50 text-blue-700"
                                                                        : "bg-amber-50 text-[#987537]"
                                                                }`}
                                                            >
                                                                {
                                                                    att.attachment_type
                                                                }
                                                            </span>
                                                            <span className="truncate font-medium text-gray-900">
                                                                {att.original_name ||
                                                                    "Attachment"}
                                                            </span>
                                                        </div>
                                                        <div className="flex shrink-0 items-center gap-2">
                                                            <a
                                                                href={fileUrl}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="rounded-md border border-gray-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-gray-700 hover:bg-gray-50"
                                                            >
                                                                View
                                                            </a>
                                                            <a
                                                                href={fileUrl}
                                                                download={
                                                                    att.original_name ||
                                                                    "attachment"
                                                                }
                                                                className="rounded-md bg-[#171717] px-2.5 py-1 text-[11px] font-semibold text-[#E6C77E] hover:bg-[#D4AF37] hover:text-black"
                                                            >
                                                                Download
                                                            </a>
                                                        </div>
                                                    </div>
                                                );
                                            }
                                        )}
                                    </div>
                                </div>
                            )}

                        {/* Validation decisions are handled in their own queue. */}
                        {view === "validation" && canValidateOrders && (
                            <div className="mt-5 rounded-xl border border-gray-200 bg-gray-50 p-4">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-600">
                                    Order Validation
                                </h3>
                                <textarea
                                    rows={2}
                                    value={validationNotes}
                                    onChange={(e) =>
                                        setValidationNotes(e.target.value)
                                    }
                                    placeholder="Add validation notes (e.g. Verified HitPay settlement, ready for production)..."
                                    className="mt-2 w-full rounded-lg border border-gray-300 bg-white p-2.5 text-xs outline-none focus:border-[#D4AF37]"
                                />
                                <div className="mt-3 flex flex-wrap gap-2">
                                    <Button
                                        type="button"
                                        disabled={
                                            savingOrder ||
                                            selectedOrder.payment_status !==
                                                "completed"
                                        }
                                        onClick={() =>
                                            void handleValidateOrder("approved")
                                        }
                                        className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        Approve & Validate Order
                                    </Button>
                                    <Button
                                        type="button"
                                        disabled={savingOrder}
                                        onClick={() =>
                                            void handleValidateOrder("rejected")
                                        }
                                        className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                                    >
                                        Reject Validation
                                    </Button>
                                </div>

                            </div>
                        )}
                        {view === "orders" && canManageOrders && (
                            <div className="mt-5 rounded-xl border border-gray-200 bg-gray-50 p-4">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-600">Fulfillment status</h3>
                                <div className="mt-3 flex flex-wrap items-center gap-2">
                                    <select value={orderStatusDraft} onChange={(e) => setOrderStatusDraft(e.target.value as Order["status"])} className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs">
                                        <option value="pending_payment">Pending Payment</option>
                                        <option value="paid">Paid - Pending Validation</option>
                                        <option value="validated">Validated</option>
                                        <option value="in_production">In Production</option>
                                        <option value="completed">Completed</option>
                                        <option value="cancelled">Cancelled</option>
                                    </select>
                                    <Button type="button" disabled={savingOrder} onClick={() => void handleUpdateOrderStatus()} className="rounded-lg bg-[#171717] px-3.5 py-2 text-xs font-semibold text-white">Save status</Button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {selectedOrder && orderDocType && (
                <OrderDocumentModal
                    order={selectedOrder}
                    docType={orderDocType}
                    onClose={() => setOrderDocType(null)}
                />
            )}
            {receiptOrder && (
                <OrderReceiptModal
                    order={receiptOrder}
                    onClose={() => setReceiptOrder(null)}
                />
            )}
        </div>
    );
}
