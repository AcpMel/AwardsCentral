"use client";
import Button from "@/components/ui/Button";

import {
    Suspense,
    useCallback,
    useEffect,
    useRef,
    useState,
    type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import BookArtistModal from "@/components/storefront/Appointments/BookArtistModal";
import OrderDocumentModal from "@/components/orders/OrderDocumentModal";
import { StoreDetailSkeleton, TableSkeleton } from "@/components/ui/Skeleton";
import { showNotificationModal } from "@/components/ui/NotificationModalProvider";
import { clearCustomerSession, isTokenExpired } from "@/services/authSession";
import { orderService } from "@/services/order.service";
import type { Order, OrderItem } from "@/types/order";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "/api";

interface CustomerProfile {
    id: number;
    email: string;
    first_name: string;
    last_name: string;
    phone_number: string | null;
    street_address: string;
    barangay: string;
    city: string;
    province: string;
    postal_code: string;
    country: string;
}

const initialProfile: CustomerProfile = {
    id: 0,
    email: "",
    first_name: "",
    last_name: "",
    phone_number: "",
    street_address: "",
    barangay: "",
    city: "",
    province: "",
    postal_code: "",
    country: "Philippines",
};

function formatPrice(price: number | string): string {
    return new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP",
        minimumFractionDigits: 2,
    }).format(Number(price) || 0);
}

function AccountPageContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const initialTab =
        searchParams.get("tab") === "orders" ? "orders" : "profile";

    const [tabOverride, setTabOverride] = useState<"profile" | "orders" | null>(
        null
    );
    const activeTab = tabOverride ?? initialTab;
    const [profile, setProfile] = useState<CustomerProfile>(initialProfile);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [orders, setOrders] = useState<Order[]>([]);
    const [ordersLoading, setOrdersLoading] = useState(false);
    const [ordersError, setOrdersError] = useState("");
    const [retryingOrder, setRetryingOrder] = useState<string | null>(null);
    const [bookingItem, setBookingItem] = useState<OrderItem | null>(null);
    const [quotationOrder, setQuotationOrder] = useState<Order | null>(null);
    const saveLockRef = useRef(false);
    const retryLockRef = useRef(false);

    const getAccessToken = useCallback(() => {
        if (typeof window === "undefined") return null;

        const token = localStorage.getItem("awardscentral_customer_access");
        if (token && isTokenExpired(token)) {
            clearCustomerSession(true);
            return null;
        }
        return token;
    }, []);

    useEffect(() => {
        let cancelled = false;

        async function loadProfile() {
            const token = getAccessToken();

            if (!token) {
                if (!cancelled) setIsLoading(false);
                return;
            }

            try {
                const response = await fetch(`${API_URL}/auth/profile/`, {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                    cache: "no-store",
                });

                if (response.status === 401) {
                    clearCustomerSession(true);
                    if (!cancelled) {
                        setError("Your session has expired. Please sign in again.");
                    }
                    return;
                }

                if (!response.ok) {
                    throw new Error("Unable to load your account information.");
                }

                const data = await response.json();

                if (!cancelled) {
                    setProfile({
                        id: data.id ?? 0,
                        email: data.email ?? "",
                        first_name: data.first_name ?? "",
                        last_name: data.last_name ?? "",
                        phone_number: data.phone_number ?? "",
                        street_address: data.street_address ?? "",
                        barangay: data.barangay ?? "",
                        city: data.city ?? "",
                        province: data.province ?? "",
                        postal_code: data.postal_code ?? "",
                        country: data.country || "Philippines",
                    });
                }
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Something went wrong while loading your account."
                    );
                }
            } finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        }

        void loadProfile();

        return () => {
            cancelled = true;
        };
    }, [getAccessToken]);

    useEffect(() => {
        if (activeTab !== "orders") return;
        const token = getAccessToken();
        if (!token) return;

        let cancelled = false;

        async function loadOrders() {
            try {
                const list = await orderService.getMyOrders();
                if (!cancelled) {
                    setOrders(list);
                    setOrdersError("");
                }
            } catch (err) {
                if (!cancelled) {
                    setOrdersError(
                        err instanceof Error
                            ? err.message
                            : "Unable to load your orders."
                    );
                }
            } finally {
                if (!cancelled) {
                    setOrdersLoading(false);
                }
            }
        }

        void loadOrders();

        return () => {
            cancelled = true;
        };
    }, [activeTab, getAccessToken]);

    const handleChange = (
        field: keyof CustomerProfile,
        value: string
    ) => {
        setProfile((previous) => ({
            ...previous,
            [field]: value,
        }));

        setSuccess("");
        setError("");
    };

    const handleSave = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (saveLockRef.current || isSaving) return;

        const token = getAccessToken();

        if (!token) {
            setError("Please sign in to update your account.");
            return;
        }

        saveLockRef.current = true;
        setIsSaving(true);
        setError("");
        setSuccess("");

        try {
            const payload = {
                first_name: profile.first_name.trim(),
                last_name: profile.last_name.trim(),
                phone_number: profile.phone_number?.trim() || "",
                street_address: profile.street_address.trim(),
                barangay: profile.barangay.trim(),
                city: profile.city.trim(),
                province: profile.province.trim(),
                postal_code: profile.postal_code.trim(),
                country: profile.country.trim(),
            };

            const response = await fetch(`${API_URL}/auth/profile/`, {
                method: "PATCH",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            });

            const data = await response.json().catch(() => ({}));

            if (response.status === 401) {
                throw new Error(
                    "Your session has expired. Please sign in again."
                );
            }

            if (!response.ok) {
                const firstError = Object.values(data)
                    .flat()
                    .find((value) => typeof value === "string");

                throw new Error(
                    typeof firstError === "string"
                        ? firstError
                        : "Unable to save your account details."
                );
            }

            setProfile((previous) => ({
                ...previous,
                ...data,
                phone_number:
                    data.phone_number ?? previous.phone_number,
            }));

            const msg = "Your account details have been updated successfully.";
            setSuccess(msg);
            showNotificationModal({
                tone: "success",
                title: "Account Saved",
                message: msg,
            });
        } catch (err) {
            const errMsg =
                err instanceof Error
                    ? err.message
                    : "Something went wrong while saving your details.";
            setError(errMsg);
            showNotificationModal({
                tone: "error",
                title: "Save Failed",
                message: errMsg,
            });
        } finally {
            saveLockRef.current = false;
            setIsSaving(false);
        }
    };

    const handleRetryHitPay = async (orderNumber: string) => {
        if (retryLockRef.current || retryingOrder) return;
        retryLockRef.current = true;
        setRetryingOrder(orderNumber);
        setOrdersError("");
        try {
            const res = await orderService.retryPayment(orderNumber);
            if (res.payment_url) {
                window.location.assign(res.payment_url);
                return;
            }
            throw new Error("HitPay URL unavailable.");
        } catch (err) {
            setOrdersError(
                err instanceof Error
                    ? err.message
                    : "Unable to initiate HitPay payment."
            );
            retryLockRef.current = false;
            setRetryingOrder(null);
        }
    };

    const inputClass =
        "w-full rounded-lg border border-[#e8e6e1] bg-white px-4 py-3 text-sm text-[#242424] outline-none transition placeholder:text-[#aaa] focus:border-[#b9964b] focus:ring-2 focus:ring-[#b9964b]/10";

    const labelClass =
        "mb-2 block text-xs font-semibold uppercase tracking-[0.08em] text-[#555]";

    if (isLoading) {
        return (
            <main className="min-h-screen bg-[#faf9f6] px-5 py-16">
                <div className="mx-auto max-w-5xl animate-pulse">
                    <div className="mb-3 h-3 w-24 rounded bg-gray-200" />
                    <div className="mb-10 h-8 w-64 rounded bg-gray-200" />

                    <div className="rounded-2xl border border-[#eee] bg-white p-8">
                        <div className="mb-8 h-5 w-48 rounded bg-gray-200" />
                        <div className="grid gap-6 md:grid-cols-2">
                            {Array.from({ length: 10 }).map((_, index) => (
                                <div key={index}>
                                    <div className="mb-3 h-3 w-24 rounded bg-gray-200" />
                                    <div className="h-12 rounded-lg bg-gray-100" />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </main>
        );
    }

    if (!getAccessToken()) {
        return (
            <main className="flex min-h-[65vh] items-center justify-center bg-[#faf9f6] px-5 py-16">
                <div className="w-full max-w-md rounded-2xl border border-[#eee] bg-white p-8 text-center shadow-sm">
                    <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#f6f2e9] text-[#a7833d]">
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            className="h-6 w-6"
                            stroke="currentColor"
                            strokeWidth="1.5"
                        >
                            <path
                                d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"
                                strokeLinecap="round"
                            />
                            <circle cx="12" cy="7" r="4" />
                        </svg>
                    </div>

                    <h1 className="text-xl font-semibold text-[#202020]">
                        Sign in to your account
                    </h1>

                    <p className="mt-2 text-sm leading-6 text-[#777]">
                        Please sign in to view your orders, customizations, and account settings.
                    </p>

                    <Button
                        onClick={() => router.push("/")}
                        className="mt-7 w-full rounded-lg bg-[#171715] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#333]"
                    >
                        Return to Home
                    </Button>
                </div>
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-[#faf9f6] px-5 py-12 sm:px-8 lg:px-12 lg:py-16">
            <div className="mx-auto max-w-5xl">
                {/* PAGE HEADER */}
                <div className="mb-8">
                    <div className="mb-3 flex items-center gap-2 text-xs text-[#999]">
                        <Link href="/" className="transition hover:text-[#a7833d]">
                            Home
                        </Link>
                        <span>/</span>
                        <span className="text-[#555]">My Account</span>
                    </div>

                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a7833d]">
                        Customer Portal
                    </p>

                    <h1 className="text-3xl font-semibold tracking-tight text-[#202020] sm:text-4xl">
                        {activeTab === "orders"
                            ? "My Orders & Customizations"
                            : "Account Details"}
                    </h1>

                    {/* TAB SWITCHER */}
                    <div className="mt-6 flex flex-wrap gap-2 border-b border-[#e9e6df] pb-3">
                        <Button
                            type="button"
                            onClick={() => setTabOverride("profile")}
                            className={`rounded-lg px-4 py-2 text-xs font-semibold uppercase tracking-wider transition ${
                                activeTab === "profile"
                                    ? "bg-[#171715] text-white"
                                    : "bg-white text-[#666] hover:bg-[#f0ede5]"
                            }`}
                        >
                            Account Details
                        </Button>
                        <Button
                            type="button"
                            onClick={() => {
                                setOrdersLoading(true);
                                setTabOverride("orders");
                            }}
                            className={`rounded-lg px-4 py-2 text-xs font-semibold uppercase tracking-wider transition ${
                                activeTab === "orders"
                                    ? "bg-[#171715] text-white"
                                    : "bg-white text-[#666] hover:bg-[#f0ede5]"
                            }`}
                        >
                            My Orders & Artist Appointments
                        </Button>
                    </div>
                </div>

                {activeTab === "orders" ? (
                    <div className="space-y-6">
                        {ordersError && (
                            <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
                                {ordersError}
                            </div>
                        )}

                        {ordersLoading ? (
                            <div className="overflow-hidden rounded-2xl border border-[#eae8e2] bg-white">
                                <TableSkeleton rows={4} columns={4} />
                            </div>
                        ) : orders.length === 0 ? (
                            <div className="rounded-2xl border border-[#eae8e2] bg-white p-10 text-center">
                                <h2 className="text-lg font-semibold text-[#202020]">
                                    No Orders Yet
                                </h2>
                                <p className="mt-2 text-sm text-[#777]">
                                    Place an order and complete HitPay payment to unlock 3D product customization and artist appointments.
                                </p>
                                <Link
                                    href="/products"
                                    className="mt-6 inline-flex rounded-xl bg-[#171715] px-6 py-3 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#a7833d]"
                                >
                                    Browse Products
                                </Link>
                            </div>
                        ) : (
                            orders.map((order) => {
                                const isPaid =
                                    order.payment_status === "completed";

                                return (
                                    <section
                                        key={order.id}
                                        className="overflow-hidden rounded-2xl border border-[#eae8e2] bg-white shadow-[0_3px_18px_rgba(0,0,0,0.025)]"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#efeee9] bg-[#fcfbf8] px-6 py-4">
                                            <div>
                                                <div className="flex flex-wrap items-center gap-2.5">
                                                    <h2 className="text-base font-bold text-[#202020]">
                                                        {order.order_number}
                                                    </h2>
                                                    <span
                                                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                            isPaid
                                                                ? "bg-emerald-50 text-emerald-700"
                                                                : order.payment_status ===
                                                                    "failed"
                                                                  ? "bg-red-50 text-red-700"
                                                                  : "bg-amber-50 text-amber-700"
                                                        }`}
                                                    >
                                                        HitPay:{" "}
                                                        {order.payment_status}
                                                    </span>
                                                    <span
                                                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                            order.validation_status ===
                                                            "approved"
                                                                ? "bg-emerald-50 text-emerald-700"
                                                                : order.validation_status ===
                                                                    "rejected"
                                                                  ? "bg-red-50 text-red-700"
                                                                  : "bg-slate-100 text-slate-700"
                                                        }`}
                                                    >
                                                        Validation:{" "}
                                                        {order.validation_status}
                                                    </span>
                                                </div>
                                                <p className="mt-1 text-xs text-[#888]">
                                                    Target Deadline:{" "}
                                                    {order.preferred_deadline} ·
                                                    Ordered{" "}
                                                    {new Date(
                                                        order.created_at
                                                    ).toLocaleDateString()}
                                                </p>
                                            </div>

                                            <div className="flex items-center gap-4">
                                                <p className="text-lg font-bold text-[#202020]">
                                                    {formatPrice(
                                                        order.total_amount
                                                    )}
                                                </p>
                                                {(order as Order & { is_quotation?: boolean }).is_quotation === true && (
                                                    <Button
                                                        type="button"
                                                        onClick={() => setQuotationOrder(order)}
                                                        className="rounded-lg border border-[#c6a15b] bg-[#fffdf7] px-4 py-2 text-xs font-semibold text-[#8a682e] transition hover:bg-[#f7f0df]"
                                                    >
                                                        View / Download Quotation
                                                    </Button>
                                                )}
                                                {!isPaid &&
                                                    order.status !==
                                                        "cancelled" && (
                                                        <Button
                                                            type="button"
                                                            disabled={
                                                                retryingOrder ===
                                                                order.order_number
                                                            }
                                                            onClick={() =>
                                                                void handleRetryHitPay(
                                                                    order.order_number
                                                                )
                                                            }
                                                            className="rounded-lg bg-[#00296b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#001d4d] disabled:opacity-60"
                                                        >
                                                            {retryingOrder ===
                                                            order.order_number
                                                                ? "Opening..."
                                                                : "Pay with HitPay"}
                                                        </Button>
                                                    )}
                                            </div>
                                        </div>

                                        {order.validation_notes && (
                                            <div className="border-b border-[#efeee9] bg-amber-50/60 px-6 py-2.5 text-xs text-amber-900">
                                                <strong>Admin Validation Note:</strong>{" "}
                                                {order.validation_notes}
                                            </div>
                                        )}

                                        {isPaid && order.items.length > 0 && (
                                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#efeee9] px-6 py-4">
                                                <div><p className="text-sm font-semibold text-[#222]">Artist appointment</p><p className="mt-0.5 text-xs text-[#888]">Appointments are scheduled for the entire order.</p></div>
                                                {order.appointments.length > 0 ? <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">Appointment scheduled</span> : <Button type="button" onClick={() => setBookingItem(order.items[0])} className="rounded-lg bg-gradient-to-r from-[#C6A15B] to-[#E6C77E] px-4 py-2 text-xs font-bold text-[#171717] shadow-sm transition hover:from-[#D4AF37] hover:to-[#F0D58F]">Book an Artist</Button>}
                                            </div>
                                        )}
                                        <div className="divide-y divide-[#f2efe8] px-6 py-4">
                                            {order.items.map((item) => (
                                                <div
                                                    key={item.id}
                                                    className="py-4 first:pt-0 last:pb-0"
                                                >
                                                    <div className="flex flex-wrap items-center justify-between gap-4">
                                                        <div>
                                                            <p className="text-sm font-semibold text-[#222]">
                                                                {
                                                                    item.product_name
                                                                }
                                                            </p>
                                                            <p className="mt-0.5 text-xs text-[#888]">
                                                                Qty:{" "}
                                                                {item.quantity}{" "}
                                                                ·{" "}
                                                                {formatPrice(
                                                                    item.line_total
                                                                )}
                                                            </p>
                                                        </div>

                                                        {(item.is_customizable || item.product_glb) && isPaid ? (
                                                            <Link href={`/customize/${item.product}?order_item=${item.id}`} className="rounded-lg bg-[#171715] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#a7833d]">
                                                                {item.customizations.length > 0 ? "Edit Customization" : "Customize Product"}
                                                            </Link>
                                                        ) : !isPaid && (item.is_customizable || item.product_glb) ? (
                                                            <span className="rounded-lg border border-[#e5dfd2] px-3 py-1.5 text-[11px] font-medium text-[#999]">Customization unlocks after HitPay payment</span>
                                                        ) : null}
                                                    </div>

                                                    {item.customizations.length >
                                                        0 && (
                                                        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-[#ebe7de] bg-[#faf9f6] p-3 text-xs">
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
                                                                        "Saved customization"
                                                                    }
                                                                    className="h-16 w-16 shrink-0 rounded-lg border border-gray-200 bg-white object-contain"
                                                                />
                                                            )}
                                                            <div className="min-w-0 flex-1">
                                                                <p className="font-semibold text-[#222]">
                                                                    Saved
                                                                    Customization:{" "}
                                                                    {item
                                                                        .customizations[0]
                                                                        .customization_name ||
                                                                        "Custom Design"}
                                                                </p>
                                                                {item
                                                                    .customizations[0]
                                                                    .preview_image && (
                                                                    <a
                                                                        href={
                                                                            item
                                                                                .customizations[0]
                                                                                .preview_image
                                                                        }
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        download
                                                                        className="mt-1 inline-block font-semibold text-[#a7833d] hover:underline"
                                                                    >
                                                                        View /
                                                                        Download
                                                                        Image →
                                                                    </a>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {order.items[0]?.id === item.id &&
                                                        order.appointments.length > 0 && (
                                                        <div className="mt-3 space-y-2">
                                                            {order.appointments.map(
                                                                (appt) => (
                                                                    <div
                                                                        key={
                                                                            appt.id
                                                                        }
                                                                        className="rounded-xl border border-[#ebe7de] bg-[#faf9f6] p-3 text-xs"
                                                                    >
                                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                                            <span className="font-semibold text-[#222]">
                                                                                Artist Appointment:{" "}
                                                                                {
                                                                                    appt.project_title
                                                                                }
                                                                            </span>
                                                                            <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#a27b31] border border-[#e6dfd1]">
                                                                                {appt.status.replaceAll(
                                                                                    "_",
                                                                                    " "
                                                                                )}
                                                                            </span>
                                                                        </div>
                                                                        <p className="mt-1 text-[#666]">
                                                                            Schedule:{" "}
                                                                            {
                                                                                appt.preferred_date
                                                                            }{" "}
                                                                            ·{" "}
                                                                            {
                                                                                appt.preferred_time_slot
                                                                            }{" "}
                                                                            (Online Consultation)
                                                                        </p>
                                                                        {appt.artist_details ? (
                                                                            <p className="mt-1 font-medium text-emerald-700">
                                                                                Assigned Artist:{" "}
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
                                                                        ) : (
                                                                            <p className="mt-1 text-amber-700">
                                                                                Waiting for admin to assign an artist.
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                )
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </section>
                                );
                            })
                        )}
                    </div>
                ) : (
                    <form onSubmit={handleSave} className="space-y-6">
                        {/* PERSONAL INFORMATION */}
                        <section className="overflow-hidden rounded-2xl border border-[#eae8e2] bg-white shadow-[0_3px_18px_rgba(0,0,0,0.025)]">
                            <div className="border-b border-[#efeee9] px-6 py-5 sm:px-8">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#f7f4ed] text-[#a7833d]">
                                        <svg
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            className="h-5 w-5"
                                            stroke="currentColor"
                                            strokeWidth="1.5"
                                        >
                                            <circle cx="12" cy="8" r="4" />
                                            <path
                                                d="M4 21v-2a8 8 0 0 1 16 0v2"
                                                strokeLinecap="round"
                                            />
                                        </svg>
                                    </div>

                                    <div>
                                        <h2 className="text-base font-semibold text-[#252525]">
                                            Personal Information
                                        </h2>
                                        <p className="mt-0.5 text-xs text-[#999]">
                                            Your basic account information
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="grid gap-5 px-6 py-7 sm:grid-cols-2 sm:gap-6 sm:px-8">
                                <div>
                                    <label className={labelClass}>
                                        First Name
                                    </label>
                                    <input
                                        type="text"
                                        value={profile.first_name}
                                        onChange={(e) =>
                                            handleChange("first_name", e.target.value)
                                        }
                                        placeholder="Enter your first name"
                                        className={inputClass}
                                        required
                                    />
                                </div>

                                <div>
                                    <label className={labelClass}>
                                        Last Name
                                    </label>
                                    <input
                                        type="text"
                                        value={profile.last_name}
                                        onChange={(e) =>
                                            handleChange("last_name", e.target.value)
                                        }
                                        placeholder="Enter your last name"
                                        className={inputClass}
                                        required
                                    />
                                </div>

                                <div>
                                    <label className={labelClass}>
                                        Email Address
                                    </label>
                                    <input
                                        type="email"
                                        value={profile.email}
                                        readOnly
                                        className={`${inputClass} cursor-not-allowed bg-[#f8f8f6] text-[#888]`}
                                    />
                                    <p className="mt-2 text-[11px] text-[#aaa]">
                                        Your registered email address cannot be changed here.
                                    </p>
                                </div>

                                <div>
                                    <label className={labelClass}>
                                        Mobile Number
                                    </label>
                                    <input
                                        type="tel"
                                        value={profile.phone_number || ""}
                                        onChange={(e) =>
                                            handleChange("phone_number", e.target.value)
                                        }
                                        placeholder="09XXXXXXXXX"
                                        className={inputClass}
                                    />
                                </div>
                            </div>
                        </section>

                        {/* SHIPPING ADDRESS */}
                        <section className="overflow-hidden rounded-2xl border border-[#eae8e2] bg-white shadow-[0_3px_18px_rgba(0,0,0,0.025)]">
                            <div className="border-b border-[#efeee9] px-6 py-5 sm:px-8">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#f7f4ed] text-[#a7833d]">
                                        <svg
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            className="h-5 w-5"
                                            stroke="currentColor"
                                            strokeWidth="1.5"
                                        >
                                            <path
                                                d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"
                                                strokeLinejoin="round"
                                            />
                                            <circle cx="12" cy="10" r="2.5" />
                                        </svg>
                                    </div>

                                    <div>
                                        <h2 className="text-base font-semibold text-[#252525]">
                                            Default Shipping Address
                                        </h2>
                                        <p className="mt-0.5 text-xs text-[#999]">
                                            Where you would like your orders delivered
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="px-6 py-7 sm:px-8">
                                <div className="grid gap-5 sm:grid-cols-2 sm:gap-6">
                                    <div className="sm:col-span-2">
                                        <label className={labelClass}>
                                            House Number / Street / Building
                                        </label>
                                        <input
                                            type="text"
                                            value={profile.street_address}
                                            onChange={(e) =>
                                                handleChange(
                                                    "street_address",
                                                    e.target.value
                                                )
                                            }
                                            placeholder="House number, street name, building, unit"
                                            className={inputClass}
                                        />
                                    </div>

                                    <div>
                                        <label className={labelClass}>
                                            Barangay
                                        </label>
                                        <input
                                            type="text"
                                            value={profile.barangay}
                                            onChange={(e) =>
                                                handleChange("barangay", e.target.value)
                                            }
                                            placeholder="Enter barangay"
                                            className={inputClass}
                                        />
                                    </div>

                                    <div>
                                        <label className={labelClass}>
                                            City / Municipality
                                        </label>
                                        <input
                                            type="text"
                                            value={profile.city}
                                            onChange={(e) =>
                                                handleChange("city", e.target.value)
                                            }
                                            placeholder="Enter city or municipality"
                                            className={inputClass}
                                        />
                                    </div>

                                    <div>
                                        <label className={labelClass}>
                                            Province
                                        </label>
                                        <input
                                            type="text"
                                            value={profile.province}
                                            onChange={(e) =>
                                                handleChange("province", e.target.value)
                                            }
                                            placeholder="Enter province"
                                            className={inputClass}
                                        />
                                    </div>

                                    <div>
                                        <label className={labelClass}>
                                            Postal Code
                                        </label>
                                        <input
                                            type="text"
                                            value={profile.postal_code}
                                            onChange={(e) =>
                                                handleChange(
                                                    "postal_code",
                                                    e.target.value
                                                )
                                            }
                                            placeholder="Enter postal code"
                                            className={inputClass}
                                        />
                                    </div>

                                    <div className="sm:col-span-2">
                                        <label className={labelClass}>
                                            Country
                                        </label>
                                        <input
                                            type="text"
                                            value={profile.country}
                                            onChange={(e) =>
                                                handleChange("country", e.target.value)
                                            }
                                            placeholder="Enter country"
                                            className={inputClass}
                                        />
                                    </div>
                                </div>
                            </div>
                        </section>

                        {error && (
                            <div
                                role="alert"
                                className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
                            >
                                {error}
                            </div>
                        )}

                        {success && (
                            <div
                                role="status"
                                className="rounded-xl border border-green-200 bg-green-50 px-5 py-4 text-sm text-green-700"
                            >
                                {success}
                            </div>
                        )}

                        <div className="flex flex-col-reverse items-center justify-between gap-4 border-t border-[#e9e6df] pt-6 sm:flex-row">
                            <p className="text-xs text-[#999]">
                                Your information is securely saved to your account.
                            </p>

                            <Button
                                type="submit"
                                disabled={isSaving}
                                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#171715] px-8 py-3.5 text-sm font-semibold text-white transition duration-300 hover:bg-[#333] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                            >
                                {isSaving ? "Saving Changes..." : "Save Changes"}
                            </Button>
                        </div>
                    </form>
                )}
            </div>

            {quotationOrder && (
                <OrderDocumentModal
                    order={quotationOrder}
                    docType="quotation"
                    onClose={() => setQuotationOrder(null)}
                />
            )}

            {bookingItem && (
                <BookArtistModal
                    isOpen={Boolean(bookingItem)}
                    onClose={() => setBookingItem(null)}
                    orderItem={bookingItem}
                    customizationId={
                        bookingItem.customizations?.[0]?.id ?? null
                    }
                    existingAppointments={bookingItem.order_appointments || []}
                    onAppointmentCreated={async () => {
                        const updated = await orderService.getMyOrders();
                        setOrders(updated);
                    }}
                />
            )}
        </main>
    );
}

export default function AccountPage() {
    return (
        <Suspense
            fallback={<StoreDetailSkeleton />}
        >
            <AccountPageContent />
        </Suspense>
    );
}
