"use client";
import Button from "@/components/ui/Button";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useRBACPermissions } from "../hooks/useRBACPermissions";
import ExportCsvButton from "@/components/admin/ExportCsvButton";
import AdminPageActions from "@/components/admin/AdminPageActions";
import AdminTablePagination from "@/components/admin/AdminTablePagination";
import { AdminPageSkeleton, TableSkeleton } from "@/components/ui/Skeleton";
import { orderService } from "@/services/order.service";
import type { AdminCustomer, Order } from "@/types/order";
import OrderReceiptModal from "@/components/orders/OrderReceiptModal";

function formatPrice(price: number | string): string {
    return new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP",
        minimumFractionDigits: 2,
    }).format(Number(price) || 0);
}

function formatDate(value?: string | null): string {
    if (!value) return "—";
    return new Date(value).toLocaleDateString("en-PH", {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

function formatDateTime(value?: string | null): string {
    if (!value) return "—";
    return new Date(value).toLocaleString("en-PH", {
        dateStyle: "medium",
        timeStyle: "short",
    });
}

function composeAddress(customer: AdminCustomer): string {
    const parts = [
        customer.street_address,
        customer.barangay,
        customer.city,
        customer.province,
        customer.postal_code,
        customer.country,
    ].filter((part) => Boolean(part && part.trim()));

    return parts.join(", ") || "No address on file";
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

export default function AdminCustomersPage() {
    const { hasPermission, loading: permissionsLoading } = useRBACPermissions();

    const canViewCustomers =
        hasPermission("customers.view") || hasPermission("orders.view");
    const canViewOrderHistory = hasPermission("customers.view_history");

    const [customers, setCustomers] = useState<AdminCustomer[]>([]);
    const [customersCount, setCustomersCount] = useState(0);
    const [customerPage, setCustomerPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Filters
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [activityFilter, setActivityFilter] = useState<
        "all" | "with_orders" | "no_orders"
    >("all");

    // Selected customer orders history modal
    const [selectedCustomer, setSelectedCustomer] =
        useState<AdminCustomer | null>(null);
    const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyError, setHistoryError] = useState("");

    // Selected single order details modal
    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
    const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

    useEffect(() => {
        const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
        return () => window.clearTimeout(timer);
    }, [search]);

    const fetchCustomers = useCallback(async () => {
        if (!canViewCustomers) return;

        try {
            setLoading(true);
            const pageResult = await orderService.adminGetCustomers({
                search: debouncedSearch,
                is_active: statusFilter,
                has_orders: activityFilter === "all" ? "" : String(activityFilter === "with_orders"),
                page: customerPage,
                page_size: 10,
            });
            setCustomers(pageResult.results);
            setCustomersCount(pageResult.count);
            setError("");
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load customers."
            );
        } finally {
            setLoading(false);
        }
    }, [canViewCustomers, debouncedSearch, statusFilter, activityFilter, customerPage]);

    const handleRefresh = async () => {
        setLoading(true);
        setError("");
        await fetchCustomers();
    };

    useEffect(() => {
        if (permissionsLoading) return;
        let cancelled = false;
        (async () => {
            if (!cancelled) {
                await fetchCustomers();
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [permissionsLoading, fetchCustomers]);

    const stats = useMemo(() => {
        const total = customersCount;
        const active = customers.filter((c) => c.is_active).length;
        const withOrders = customers.filter((c) => c.orders_count > 0).length;
        const totalRevenue = customers.reduce(
            (sum, c) => sum + Number(c.total_spent || 0),
            0
        );
        return { total, active, withOrders, totalRevenue };
    }, [customers, customersCount]);

    const openOrderHistory = async (customer: AdminCustomer) => {
        setSelectedOrder(null);
        setSelectedCustomer(customer);
        setCustomerOrders([]);
        setHistoryError("");
        setHistoryLoading(true);

        try {
            const res = await orderService.adminGetCustomerOrders(customer.id);
            setSelectedCustomer(res.customer);
            setCustomerOrders(res.orders);
        } catch (err) {
            setHistoryError(
                err instanceof Error
                    ? err.message
                    : "Unable to load customer order history."
            );
        } finally {
            setHistoryLoading(false);
        }
    };

    if (permissionsLoading) {
        return <AdminPageSkeleton statsCount={4} rows={5} />;
    }

    if (!canViewCustomers) {
        return (
            <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
                <h2 className="text-lg font-bold text-gray-900">
                    Access Denied
                </h2>
                <p className="mt-2 text-sm text-gray-500">
                    You need the <code>customers.view</code> permission to access customer records.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <header className="flex flex-col gap-5 border-b border-gray-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#a17a2b]">Customer relations</p>
                    <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-950">Customer Management &amp; Order History</h1>
                    <p className="mt-1 max-w-2xl text-sm leading-6 text-gray-500">Browse customer accounts and review order, payment, customization, and appointment history.</p>
                </div>
                <AdminPageActions>
                    <ExportCsvButton filename={`customers-page-${customerPage}`} rows={customers} label="Export Page" columns={[
                        { header: "ID", value: (customer) => customer.id },
                        { header: "Name", value: (customer) => customer.full_name },
                        { header: "Email", value: (customer) => customer.email },
                        { header: "Phone", value: (customer) => customer.phone_number || "" },
                        { header: "Address", value: (customer) => composeAddress(customer) },
                        { header: "Active", value: (customer) => customer.is_active ? "Yes" : "No" },
                        { header: "Orders", value: (customer) => customer.orders_count },
                        { header: "Paid orders", value: (customer) => customer.paid_orders_count },
                        { header: "Paid spend", value: (customer) => customer.total_spent },
                        { header: "Last order", value: (customer) => formatDate(customer.last_order_at) },
                    ]} />
                    <Button type="button" onClick={() => void handleRefresh()} className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:border-amber-300 hover:bg-amber-50">Refresh Customers</Button>
                </AdminPageActions>
            </header>

            {/* STATS */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Total Customers
                    </p>
                    <p className="mt-2 text-2xl font-bold text-gray-900">
                        {stats.total}
                    </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                        Active Accounts
                    </p>
                    <p className="mt-2 text-2xl font-bold text-emerald-900">
                        {stats.active}
                    </p>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                        Customers With Orders
                    </p>
                    <p className="mt-2 text-2xl font-bold text-blue-900">
                        {stats.withOrders}
                    </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                        Total Paid Spend
                    </p>
                    <p className="mt-2 text-2xl font-bold text-amber-900">
                        {formatPrice(stats.totalRevenue)}
                    </p>
                </div>
            </div>

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {/* FILTERS */}
            <div className="admin-filter-bar grid grid-cols-1 gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-3">
                <input
                    type="text"
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setCustomerPage(1); }}
                    placeholder="Search name, email, phone, city, province..."
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#D4AF37]"
                />
                <select
                    value={statusFilter}
                    onChange={(e) => { setStatusFilter(e.target.value); setCustomerPage(1); }}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none"
                >
                    <option value="">All Account Statuses</option>
                    <option value="true">Active Only</option>
                    <option value="false">Inactive Only</option>
                </select>
                <select
                    value={activityFilter}
                    onChange={(e) =>
                        { setActivityFilter(
                            e.target.value as
                                | "all"
                                | "with_orders"
                                | "no_orders"
                        ); setCustomerPage(1); }
                    }
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none"
                >
                    <option value="all">All Order Activity</option>
                    <option value="with_orders">Has Orders</option>
                    <option value="no_orders">No Orders Yet</option>
                </select>
            </div>

            {/* CUSTOMERS TABLE */}
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                    <table className="admin-data-table min-w-full divide-y divide-gray-200 text-sm">
                        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                            <tr>
                                <th className="px-4 py-3.5">Customer</th>
                                <th className="px-4 py-3.5">Contact</th>
                                <th className="px-4 py-3.5">Location</th>
                                <th className="px-4 py-3.5">Status</th>
                                <th className="px-4 py-3.5">Orders</th>
                                <th className="px-4 py-3.5">Paid Spend</th>
                                <th className="px-4 py-3.5">Last Order</th>
                                <th className="px-4 py-3.5 text-right">
                                    History
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={8}>
                                        <TableSkeleton rows={5} columns={8} />
                                    </td>
                                </tr>
                            ) : customers.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={8}
                                        className="px-4 py-10 text-center text-gray-500"
                                    >
                                        No customers found matching your filters.
                                    </td>
                                </tr>
                            ) : (
                                customers.map((customer) => {
                                    const initials =
                                        (
                                            (customer.first_name?.[0] || "") +
                                            (customer.last_name?.[0] || "")
                                        ).toUpperCase() ||
                                        customer.email[0].toUpperCase();

                                    return (
                                        <tr
                                            key={customer.id}
                                            className="hover:bg-gray-50"
                                        >
                                            <td className="px-4 py-3.5">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#171717] text-xs font-bold text-[#D4AF37]">
                                                        {initials}
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold text-gray-900">
                                                            {customer.full_name}
                                                        </p>
                                                        <p className="text-xs text-gray-400">
                                                            Joined{" "}
                                                            {formatDate(
                                                                customer.date_joined
                                                            )}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <p className="text-gray-800">
                                                    {customer.email}
                                                </p>
                                                <p className="text-xs text-gray-500">
                                                    {customer.phone_number ||
                                                        "No phone"}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3.5 text-xs text-gray-600">
                                                {[
                                                    customer.city,
                                                    customer.province,
                                                ]
                                                    .filter(Boolean)
                                                    .join(", ") ||
                                                    customer.country ||
                                                    "—"}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <Badge
                                                    label={
                                                        customer.is_active
                                                            ? "Active"
                                                            : "Inactive"
                                                    }
                                                    tone={
                                                        customer.is_active
                                                            ? "green"
                                                            : "slate"
                                                    }
                                                />
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <p className="font-semibold text-gray-900">
                                                    {customer.orders_count}{" "}
                                                    {customer.orders_count === 1
                                                        ? "order"
                                                        : "orders"}
                                                </p>
                                                <p className="text-xs text-emerald-700">
                                                    {customer.paid_orders_count}{" "}
                                                    paid
                                                </p>
                                            </td>
                                            <td className="px-4 py-3.5 font-semibold text-gray-900">
                                                {formatPrice(
                                                    customer.total_spent
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 text-xs text-gray-600">
                                                {formatDate(
                                                    customer.last_order_at
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 text-right">
                                                {canViewOrderHistory ? (
                                                    <Button
                                                        type="button"
                                                        onClick={() =>
                                                            void openOrderHistory(
                                                                customer
                                                            )
                                                        }
                                                        className="rounded-lg bg-[#171717] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#D4AF37] hover:text-black"
                                                    >
                                                        View Orders History
                                                    </Button>
                                                ) : (
                                                    <span className="text-xs text-gray-400">
                                                        Restricted
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
                <AdminTablePagination
                    page={customerPage}
                    pageSize={10}
                    totalItems={customersCount}
                    onPageChange={setCustomerPage}
                />
            </div>

            {/* CUSTOMER ORDER HISTORY MODAL */}
            {selectedCustomer && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4">
                    <div className="my-8 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
                        {/* MODAL HEADER */}
                        <div className="flex items-start justify-between border-b border-gray-200 bg-gray-50 px-6 py-5">
                            <div>
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <h2 className="text-xl font-bold text-gray-900">
                                        {selectedCustomer.full_name}
                                    </h2>
                                    <Badge
                                        label={
                                            selectedCustomer.is_active
                                                ? "Active"
                                                : "Inactive"
                                        }
                                        tone={
                                            selectedCustomer.is_active
                                                ? "green"
                                                : "slate"
                                        }
                                    />
                                </div>
                                <p className="mt-1 text-xs text-gray-600">
                                    {selectedCustomer.email} ·{" "}
                                    {selectedCustomer.phone_number || "No phone"}
                                </p>
                                <p className="mt-1 text-xs text-gray-500">
                                    Address: {composeAddress(selectedCustomer)}
                                </p>
                            </div>

                            <Button
                                type="button"
                                onClick={() => setSelectedCustomer(null)}
                                className="rounded-lg px-3 py-1 text-sm text-gray-500 hover:bg-gray-200"
                            >
                                ✕
                            </Button>
                        </div>

                        {/* SUMMARY BAR */}
                        <div className="grid grid-cols-3 gap-4 border-b border-gray-200 bg-white px-6 py-3.5 text-xs">
                            <div>
                                <span className="font-semibold uppercase text-gray-400">
                                    Total Orders
                                </span>
                                <p className="mt-0.5 text-base font-bold text-gray-900">
                                    {selectedCustomer.orders_count}
                                </p>
                            </div>
                            <div>
                                <span className="font-semibold uppercase text-gray-400">
                                    Paid Orders
                                </span>
                                <p className="mt-0.5 text-base font-bold text-emerald-700">
                                    {selectedCustomer.paid_orders_count}
                                </p>
                            </div>
                            <div>
                                <span className="font-semibold uppercase text-gray-400">
                                    Total Paid Spend
                                </span>
                                <p className="mt-0.5 text-base font-bold text-gray-900">
                                    {formatPrice(selectedCustomer.total_spent)}
                                </p>
                            </div>
                        </div>

                        {/* ORDER HISTORY BODY */}
                        <div className="flex-1 overflow-y-auto p-6">
                            {historyLoading ? (
                                <div className="py-12 text-center text-sm text-gray-500">
                                    Loading customer order history...
                                </div>
                            ) : historyError ? (
                                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                                    {historyError}
                                </div>
                            ) : customerOrders.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-10 text-center">
                                    <p className="text-sm font-semibold text-gray-800">
                                        No Orders Yet
                                    </p>
                                    <p className="mt-1 text-xs text-gray-500">
                                        This customer has not placed any orders yet.
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {customerOrders.map((order) => (
                                        <div
                                            key={order.id}
                                            role="button"
                                            tabIndex={0}
                                            onClick={() =>
                                                setSelectedOrder(order)
                                            }
                                            onKeyDown={(e) => {
                                                if (
                                                    e.key === "Enter" ||
                                                    e.key === " "
                                                ) {
                                                    e.preventDefault();
                                                    setSelectedOrder(order);
                                                }
                                            }}
                                            className="w-full cursor-pointer rounded-xl border border-gray-200 bg-white p-4 text-left shadow-sm transition hover:border-[#D4AF37] hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                                        >
                                            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-3">
                                                <div>
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="text-sm font-bold text-gray-900">
                                                            {order.order_number}
                                                        </span>
                                                        <Badge
                                                            label={`HitPay: ${order.payment_status}`}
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
                                                        <Badge
                                                            label={`Validation: ${order.validation_status}`}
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
                                                        <Badge
                                                            label={order.status.replaceAll(
                                                                "_",
                                                                " "
                                                            )}
                                                            tone="blue"
                                                        />
                                                    </div>
                                                    <p className="mt-1 text-xs text-gray-500">
                                                        Ordered:{" "}
                                                        {formatDateTime(
                                                            order.created_at
                                                        )}{" "}
                                                        · Target Deadline:{" "}
                                                        {
                                                            order.preferred_deadline
                                                        }
                                                    </p>
                                                </div>

                                                <div className="text-right">
                                                    <p className="text-base font-bold text-gray-900">
                                                        {formatPrice(
                                                            order.total_amount
                                                        )}
                                                    </p>
                                                    {order.latest_payment && (
                                                        <p className="font-mono text-[11px] text-gray-500">
                                                            {order.latest_payment
                                                                .payment_method ||
                                                                order
                                                                    .latest_payment
                                                                    .reference_number}
                                                        </p>
                                                    )}
                                                    <p className="mt-1 text-[11px] font-semibold text-[#9a7622]">
                                                        Click to view full details →
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="mt-3 space-y-2">
                                                {order.items.map((item) => (
                                                    <div
                                                        key={item.id}
                                                        className="rounded-lg bg-gray-50 p-3 text-xs"
                                                    >
                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                            <p className="font-semibold text-gray-900">
                                                                {
                                                                    item.product_name
                                                                }{" "}
                                                                <span className="font-normal text-gray-500">
                                                                    ×{" "}
                                                                    {
                                                                        item.quantity
                                                                    }
                                                                </span>
                                                            </p>
                                                            <p className="font-semibold text-gray-900">
                                                                {formatPrice(
                                                                    item.line_total
                                                                )}
                                                            </p>
                                                        </div>

                                                        {item.customizations
                                                            .length > 0 && (
                                                            <div className="mt-2 flex items-center gap-3 text-amber-800">
                                                                {item
                                                                    .customizations[0]
                                                                    .preview_image && (
                                                                    /* eslint-disable-next-line @next/next/no-img-element */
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
                                                                        className="h-12 w-12 shrink-0 rounded-md border border-amber-200 bg-white object-contain"
                                                                    />
                                                                )}
                                                                <p>
                                                                    Customization:{" "}
                                                                    <strong>
                                                                        {
                                                                            item
                                                                                .customizations[0]
                                                                                .customization_name
                                                                        }
                                                                    </strong>{" "}
                                                                    (
                                                                    {
                                                                        item
                                                                            .customizations[0]
                                                                            .status
                                                                    }
                                                                    )
                                                                </p>
                                                            </div>
                                                        )}

                                                        {item.appointments
                                                            .length > 0 &&
                                                            item.appointments.map(
                                                                (appt) => (
                                                                    <p
                                                                        key={
                                                                            appt.id
                                                                        }
                                                                        className="mt-1 text-blue-800"
                                                                    >
                                                                        Online Artist Appointment:{" "}
                                                                        <strong>
                                                                            {
                                                                                appt.project_title
                                                                            }
                                                                        </strong>{" "}
                                                                        (
                                                                        {
                                                                            appt.preferred_date
                                                                        }{" "}
                                                                        ·{" "}
                                                                        {
                                                                            appt.preferred_time_slot
                                                                        }
                                                                        ) —
                                                                        Artist:{" "}
                                                                        <strong>
                                                                            {appt
                                                                                .artist_details
                                                                                ?.name ||
                                                                                "Unassigned"}
                                                                        </strong>
                                                                    </p>
                                                                )
                                                            )}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* MODAL FOOTER */}
                        <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-6 py-4">
                            <Link
                                href="/admin/orders"
                                className="text-xs font-semibold text-[#9a7622] hover:underline"
                            >
                                Go to Orders & Validations →
                            </Link>
                            <Button
                                type="button"
                                onClick={() => {
                                    setSelectedOrder(null);
                                    setSelectedCustomer(null);
                                }}
                                className="rounded-lg bg-[#171717] px-5 py-2 text-xs font-semibold text-white"
                            >
                                Close
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* SELECTED ORDER FULL DETAILS MODAL */}
            {selectedOrder && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/70 p-4">
                    <div className="my-8 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
                        {/* HEADER */}
                        <div className="flex items-start justify-between border-b border-gray-200 bg-gray-50 px-6 py-5">
                            <div>
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <h2 className="text-xl font-bold text-gray-900">
                                        Order {selectedOrder.order_number}
                                    </h2>
                                    <Badge
                                        label={`HitPay: ${selectedOrder.payment_status}`}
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
                                    <Badge
                                        label={`Validation: ${selectedOrder.validation_status}`}
                                        tone={
                                            selectedOrder.validation_status ===
                                            "approved"
                                                ? "green"
                                                : selectedOrder.validation_status ===
                                                    "rejected"
                                                  ? "red"
                                                  : "amber"
                                        }
                                    />
                                    <Badge
                                        label={selectedOrder.status.replaceAll(
                                            "_",
                                            " "
                                        )}
                                        tone="blue"
                                    />
                                </div>
                                <p className="mt-1 text-xs text-gray-500">
                                    Placed:{" "}
                                    {formatDateTime(selectedOrder.created_at)} ·
                                    Updated:{" "}
                                    {formatDateTime(selectedOrder.updated_at)} ·
                                    Preferred Deadline:{" "}
                                    <strong>
                                        {selectedOrder.preferred_deadline}
                                    </strong>
                                </p>
                            </div>

                            <Button
                                type="button"
                                onClick={() => setSelectedOrder(null)}
                                className="rounded-lg px-3 py-1 text-sm text-gray-500 hover:bg-gray-200"
                            >
                                ✕
                            </Button>
                        </div>

                        {/* BODY */}
                        <div className="flex-1 space-y-5 overflow-y-auto p-6">
                            {selectedOrder.payment_status === "completed" && (
                                <div className="flex justify-end">
                                    <Button type="button" onClick={() => setReceiptOrder(selectedOrder)} className="rounded-lg bg-[#171715] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#a27b31]">
                                        View Order Receipt
                                    </Button>
                                </div>
                            )}

                            <section className="rounded-xl border border-gray-200 bg-white p-4">
                                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-500">Order Attachments ({selectedOrder.attachments?.length || 0})</h3>
                                {selectedOrder.attachments?.length ? (
                                    <div className="flex flex-wrap gap-2">
                                        {selectedOrder.attachments.map(file => (
                                            <a key={file.id} href={file.file} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-semibold text-[#8a6829] hover:border-[#c6a15b]">
                                                <span>{file.attachment_type === "logo" ? "Logo" : "Namelist"}</span>
                                                <span className="max-w-[220px] truncate text-gray-700">{file.original_name || "Open attachment"}</span>
                                                <span aria-hidden="true">↗</span>
                                            </a>
                                        ))}
                                    </div>
                                ) : <p className="text-xs text-gray-500">No files attached to this order.</p>}
                            </section>

                            <section className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
                                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-blue-900">Artist Appointments for This Order ({selectedOrder.appointments?.length || 0})</h3>
                                {selectedOrder.appointments?.length ? (
                                    <div className="space-y-2">
                                        {selectedOrder.appointments.map(appt => (
                                            <div key={appt.id} className="rounded-lg border border-blue-100 bg-white p-3 text-xs text-blue-950">
                                                <div className="flex flex-wrap items-center justify-between gap-2"><strong>{appt.project_title}</strong><Badge label={appt.status.replaceAll("_", " ")} tone={appt.status === "assigned" ? "green" : appt.status === "completed" ? "blue" : appt.status === "cancelled" ? "red" : "amber"} /></div>
                                                <p className="mt-1">{appt.preferred_date} · {appt.preferred_time_slot} · Online</p>
                                                <p className="mt-1">Artist: <strong>{appt.artist_details?.name || "Unassigned"}</strong></p>
                                                {appt.notes && <p className="mt-1">Customer brief: {appt.notes}</p>}
                                                {appt.admin_notes && <p className="mt-1">Admin notes: {appt.admin_notes}</p>}
                                            </div>
                                        ))}
                                    </div>
                                ) : <p className="text-xs text-blue-800">No artist appointment booked for this order.</p>}
                            </section>

                            {/* CUSTOMER, SHIPPING & FINANCIALS */}
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs">
                                    <p className="font-bold uppercase tracking-wider text-gray-500">
                                        Customer & Delivery Snapshot
                                    </p>
                                    <p className="mt-2 text-sm font-semibold text-gray-900">
                                        {selectedOrder.customer_name ||
                                            selectedCustomer?.full_name ||
                                            "—"}
                                    </p>
                                    <p className="text-gray-600">
                                        {selectedOrder.customer_email ||
                                            selectedCustomer?.email}
                                    </p>
                                    <p className="text-gray-600">
                                        Phone:{" "}
                                        {selectedOrder.customer_phone || "—"}
                                    </p>
                                    <p className="mt-2 text-gray-600">
                                        Shipping Address:{" "}
                                        {selectedOrder.shipping_address || "—"}
                                    </p>
                                    <p className="mt-2 text-gray-600">
                                        Order Notes:{" "}
                                        {selectedOrder.order_notes || "None"}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs">
                                    <p className="font-bold uppercase tracking-wider text-gray-500">
                                        Payment & Validation Summary
                                    </p>
                                    <div className="mt-2 space-y-1 text-gray-700">
                                        <p>
                                            Subtotal:{" "}
                                            <strong>
                                                {formatPrice(
                                                    selectedOrder.subtotal
                                                )}
                                            </strong>
                                        </p>
                                        <p className="text-sm">
                                            Total ({selectedOrder.currency}):{" "}
                                            <strong className="text-gray-900">
                                                {formatPrice(
                                                    selectedOrder.total_amount
                                                )}
                                            </strong>
                                        </p>
                                        <p>
                                            Paid At:{" "}
                                            {formatDateTime(
                                                selectedOrder.paid_at
                                            )}
                                        </p>
                                        <p>
                                            Validation Status:{" "}
                                            <strong className="capitalize">
                                                {
                                                    selectedOrder.validation_status
                                                }
                                            </strong>
                                        </p>
                                        {selectedOrder.validated_by_email && (
                                            <p>
                                                Validated By:{" "}
                                                {
                                                    selectedOrder.validated_by_email
                                                }{" "}
                                                (
                                                {formatDateTime(
                                                    selectedOrder.validated_at
                                                )}
                                                )
                                            </p>
                                        )}
                                        {selectedOrder.validation_notes && (
                                            <p>
                                                Validation Notes:{" "}
                                                {selectedOrder.validation_notes}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* HITPAY PAYMENT TRANSACTIONS */}
                            <div>
                                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-500">
                                    HitPay Payment Transactions (
                                    {selectedOrder.payments.length})
                                </h3>
                                {selectedOrder.payments.length === 0 ? (
                                    <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-4 text-xs text-gray-500">
                                        No HitPay payment records found.
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        {selectedOrder.payments.map((pmt) => (
                                            <div
                                                key={pmt.id}
                                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-3.5 text-xs"
                                            >
                                                <div className="space-y-0.5">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="font-bold uppercase text-gray-900">
                                                            {pmt.provider}
                                                        </span>
                                                        <Badge
                                                            label={pmt.status}
                                                            tone={
                                                                pmt.status ===
                                                                "completed"
                                                                    ? "green"
                                                                    : pmt.status ===
                                                                        "failed"
                                                                      ? "red"
                                                                      : "amber"
                                                            }
                                                        />
                                                        {pmt.is_simulated && (
                                                            <Badge
                                                                label="Simulated Sandbox"
                                                                tone="slate"
                                                            />
                                                        )}
                                                    </div>
                                                    <p className="text-gray-600">
                                                        Reference:{" "}
                                                        <span className="font-mono">
                                                            {
                                                                pmt.reference_number
                                                            }
                                                        </span>
                                                    </p>
                                                    {pmt.hitpay_payment_request_id && (
                                                        <p className="text-gray-600">
                                                            HitPay Request ID:{" "}
                                                            <span className="font-mono">
                                                                {
                                                                    pmt.hitpay_payment_request_id
                                                                }
                                                            </span>
                                                        </p>
                                                    )}
                                                    {pmt.hitpay_payment_id && (
                                                        <p className="text-gray-600">
                                                            HitPay Payment ID:{" "}
                                                            <span className="font-mono">
                                                                {
                                                                    pmt.hitpay_payment_id
                                                                }
                                                            </span>
                                                        </p>
                                                    )}
                                                </div>

                                                <div className="text-right">
                                                    <p className="text-sm font-bold text-gray-900">
                                                        {formatPrice(pmt.amount)}
                                                    </p>
                                                    <p className="text-gray-600">
                                                        Method:{" "}
                                                        {pmt.payment_method ||
                                                            "—"}
                                                    </p>
                                                    <p className="text-gray-500">
                                                        Paid:{" "}
                                                        {formatDateTime(
                                                            pmt.paid_at
                                                        )}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* ORDER ITEMS, CUSTOMIZATIONS & APPOINTMENTS */}
                            <div>
                                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-500">
                                    Ordered Items ({selectedOrder.items.length})
                                </h3>
                                <div className="space-y-3">
                                    {selectedOrder.items.map((item) => {
                                        return (
                                            <div
                                                key={item.id}
                                                className="rounded-xl border border-gray-200 bg-white p-4 text-xs"
                                            >
                                                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-gray-100 pb-2.5">
                                                    <div>
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <p className="text-sm font-bold text-gray-900">
                                                                {
                                                                    item.product_name
                                                                }
                                                            </p>
                                                            <Badge
                                                                label={
                                                                    item.is_customizable ||
                                                                    item.product_glb
                                                                        ? "Customizable"
                                                                        : "Non-Customizable"
                                                                }
                                                                tone={
                                                                    item.is_customizable ||
                                                                    item.product_glb
                                                                        ? "amber"
                                                                        : "slate"
                                                                }
                                                            />
                                                        </div>
                                                        <p className="mt-0.5 text-gray-500">
                                                            {item.product_type ||
                                                                "Product"}{" "}
                                                            · Unit Price:{" "}
                                                            {formatPrice(
                                                                item.unit_price
                                                            )}{" "}
                                                            · Quantity:{" "}
                                                            {item.quantity}
                                                        </p>
                                                    </div>
                                                    <p className="text-sm font-bold text-gray-900">
                                                        {formatPrice(
                                                            item.line_total
                                                        )}
                                                    </p>
                                                </div>

                                                {/* CUSTOMIZATIONS */}
                                                {item.customizations.length >
                                                    0 && (
                                                    <div className="mt-3 space-y-2">
                                                        {item.customizations.map(
                                                            (cust) => {
                                                                const bodyElements =
                                                                    Array.isArray(
                                                                        (
                                                                            cust.design_data as {
                                                                                body?: {
                                                                                    elements?: unknown[];
                                                                                };
                                                                            }
                                                                        )?.body
                                                                            ?.elements
                                                                    )
                                                                        ? (
                                                                              cust.design_data as {
                                                                                  body: {
                                                                                      elements: {
                                                                                          type?: string;
                                                                                          text?: string;
                                                                                      }[];
                                                                                  };
                                                                              }
                                                                          ).body
                                                                              .elements
                                                                        : [];

                                                                return (
                                                                    <div
                                                                        key={
                                                                            cust.id
                                                                        }
                                                                        className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-amber-950"
                                                                    >
                                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                                            <p className="font-semibold">
                                                                                Customization:{" "}
                                                                                {cust.customization_name ||
                                                                                    "Untitled"}
                                                                            </p>
                                                                            <Badge
                                                                                label={
                                                                                    cust.status
                                                                                }
                                                                                tone={
                                                                                    cust.status ===
                                                                                    "submitted"
                                                                                        ? "green"
                                                                                        : "amber"
                                                                                }
                                                                            />
                                                                        </div>
                                                                        <p className="mt-1 text-amber-900">
                                                                            Design
                                                                            Elements:{" "}
                                                                            {
                                                                                bodyElements.length
                                                                            }{" "}
                                                                            ·
                                                                            Updated:{" "}
                                                                            {formatDateTime(
                                                                                cust.updated_at
                                                                            )}
                                                                        </p>
                                                                        {cust.preview_image && (
                                                                            <div className="mt-2.5 flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-white p-2.5">
                                                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                                                <img
                                                                                    src={
                                                                                        cust.preview_image
                                                                                    }
                                                                                    alt={
                                                                                        cust.customization_name ||
                                                                                        "Saved customization image"
                                                                                    }
                                                                                    className="h-24 w-24 rounded-md border border-gray-200 bg-gray-50 object-contain"
                                                                                />
                                                                                <div className="space-y-1 text-[11px]">
                                                                                    <p className="font-semibold text-gray-900">
                                                                                        Saved Customization Image
                                                                                    </p>
                                                                                    <div className="flex flex-wrap gap-3">
                                                                                        <a
                                                                                            href={
                                                                                                cust.preview_image
                                                                                            }
                                                                                            target="_blank"
                                                                                            rel="noopener noreferrer"
                                                                                            className="font-semibold text-[#9a7622] hover:underline"
                                                                                        >
                                                                                            Open Image →
                                                                                        </a>
                                                                                        <a
                                                                                            href={
                                                                                                cust.preview_image
                                                                                            }
                                                                                            download
                                                                                            className="font-semibold text-gray-700 hover:underline"
                                                                                        >
                                                                                            Download PNG
                                                                                        </a>
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                        )}
                                                                        {bodyElements.length >
                                                                            0 && (
                                                                            <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-[11px]">
                                                                                {bodyElements.map(
                                                                                    (
                                                                                        el,
                                                                                        idx
                                                                                    ) => (
                                                                                        <li
                                                                                            key={
                                                                                                idx
                                                                                            }
                                                                                        >
                                                                                            {el.type ===
                                                                                            "text"
                                                                                                ? `Text: "${el.text || ""}"`
                                                                                                : "Uploaded Image Element"}
                                                                                        </li>
                                                                                    )
                                                                                )}
                                                                            </ul>
                                                                        )}
                                                                    </div>
                                                                );
                                                            }
                                                        )}
                                                    </div>
                                                )}

                                                {/* ARTIST APPOINTMENTS */}
                                                {item.appointments.length >
                                                    0 && (
                                                    <div className="mt-3 space-y-2">
                                                        {item.appointments.map(
                                                            (appt) => (
                                                                <div
                                                                    key={
                                                                        appt.id
                                                                    }
                                                                    className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-blue-950"
                                                                >
                                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                                        <p className="font-semibold">
                                                                            Online
                                                                            Artist
                                                                            Appointment:{" "}
                                                                            {
                                                                                appt.project_title
                                                                            }
                                                                        </p>
                                                                        <Badge
                                                                            label={appt.status.replaceAll(
                                                                                "_",
                                                                                " "
                                                                            )}
                                                                            tone={
                                                                                appt.status ===
                                                                                "assigned"
                                                                                    ? "green"
                                                                                    : appt.status ===
                                                                                        "completed"
                                                                                      ? "blue"
                                                                                      : appt.status ===
                                                                                          "cancelled"
                                                                                        ? "red"
                                                                                        : "amber"
                                                                            }
                                                                        />
                                                                    </div>
                                                                    <p className="mt-1">
                                                                        Schedule:{" "}
                                                                        {
                                                                            appt.preferred_date
                                                                        }{" "}
                                                                        ·{" "}
                                                                        {
                                                                            appt.preferred_time_slot
                                                                        }{" "}
                                                                        (Online
                                                                        Consultation)
                                                                    </p>
                                                                    {appt.notes && (
                                                                        <p className="mt-1">
                                                                            Customer
                                                                            Brief:{" "}
                                                                            {
                                                                                appt.notes
                                                                            }
                                                                        </p>
                                                                    )}
                                                                    {appt.artist_details ? (
                                                                        <div className="mt-2 rounded-md bg-white/80 p-2 text-emerald-900">
                                                                            <p className="font-semibold">
                                                                                Assigned
                                                                                Artist:{" "}
                                                                                {
                                                                                    appt
                                                                                        .artist_details
                                                                                        .name
                                                                                }{" "}
                                                                                (
                                                                                {
                                                                                    appt
                                                                                        .artist_details
                                                                                        .email
                                                                                }
                                                                                )
                                                                            </p>
                                                                            {appt
                                                                                .artist_details
                                                                                .specialty && (
                                                                                <p>
                                                                                    Specialty:{" "}
                                                                                    {
                                                                                        appt
                                                                                            .artist_details
                                                                                            .specialty
                                                                                    }
                                                                                </p>
                                                                            )}
                                                                            {appt.assigned_by_email && (
                                                                                <p>
                                                                                    Assigned
                                                                                    By:{" "}
                                                                                    {
                                                                                        appt.assigned_by_email
                                                                                    }{" "}
                                                                                    on{" "}
                                                                                    {formatDateTime(
                                                                                        appt.assigned_at
                                                                                    )}
                                                                                </p>
                                                                            )}
                                                                            {appt.admin_notes && (
                                                                                <p>
                                                                                    Admin
                                                                                    Notes:{" "}
                                                                                    {
                                                                                        appt.admin_notes
                                                                                    }
                                                                                </p>
                                                                            )}
                                                                        </div>
                                                                    ) : (
                                                                        <p className="mt-1 font-medium text-amber-800">
                                                                            Artist:
                                                                            Unassigned
                                                                            (Pending
                                                                            Admin
                                                                            Assignment)
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            )
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* FOOTER */}
                        <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-6 py-4">
                            <Link
                                href="/admin/orders"
                                className="text-xs font-semibold text-[#9a7622] hover:underline"
                            >
                                Manage Validation & Artist Assignment in Orders →
                            </Link>
                            <div className="flex gap-2">
                                <Button
                                    type="button"
                                    onClick={() => setSelectedOrder(null)}
                                    className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                                >
                                    Back to Orders History
                                </Button>
                                <Button
                                    type="button"
                                    onClick={() => {
                                        setSelectedOrder(null);
                                        setSelectedCustomer(null);
                                    }}
                                    className="rounded-lg bg-[#171717] px-5 py-2 text-xs font-semibold text-white"
                                >
                                    Close All
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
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
