"use client";
import Button from "@/components/ui/Button";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import type { Product } from "@/types/product";
import type { CustomizationAccessResponse, OrderItem } from "@/types/order";
import { getProductById } from "@/services/product.service";
import { orderService } from "@/services/order.service";
import { useCustomerAuth } from "@/components/auth/hooks/useCustomerAuth";
import CustomerLoginModal from "@/components/auth/CustomerLoginModal";
import { useCart } from "@/components/storefront/Cart/CartContext";
import ArtistAppointmentSection from "./ArtistAppointmentSection";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "/api";

function getImageUrl(image?: string | null): string {
    if (!image) return "/images/product-placeholder.png";
    if (image.startsWith("http://") || image.startsWith("https://")) {
        return image;
    }
    const baseUrl = API_URL.replace(/\/api\/?$/, "").replace(/\/$/, "");
    return `${baseUrl}${image.startsWith("/") ? image : `/${image}`}`;
}

interface Props {
    productId: string;
}

export default function BookArtistPage({ productId }: Props) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const orderItemParam = searchParams.get("order_item");

    const { isAuthenticated, isLoading: authLoading } = useCustomerAuth();
    const { addToCart } = useCart();

    const [product, setProduct] = useState<Product | null>(null);
    const [accessData, setAccessData] =
        useState<CustomizationAccessResponse | null>(null);
    const [selectedOrderItemId, setSelectedOrderItemId] = useState<
        number | null
    >(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [isLoginOpen, setIsLoginOpen] = useState(false);

    const fetchData = useCallback(async () => {
        const id = Number(productId);

        if (!Number.isInteger(id) || id <= 0) {
            setError("Invalid product ID.");
            setLoading(false);
            return;
        }

        try {
            const productResult = await getProductById(id);
            setProduct(productResult);

            if (!isAuthenticated) {
                setAccessData(null);
                setLoading(false);
                return;
            }

            const requestedOrderItemId =
                orderItemParam && Number.isInteger(Number(orderItemParam))
                    ? Number(orderItemParam)
                    : null;

            const access = await orderService.checkCustomizationAccess(
                id,
                requestedOrderItemId
            );
            setAccessData(access);

            if (access.selected_order_item) {
                setSelectedOrderItemId(access.selected_order_item.id);
            }
            setError("");
        } catch (err) {
            console.error("Book artist load error:", err);
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load artist booking page."
            );
        } finally {
            setLoading(false);
        }
    }, [productId, orderItemParam, isAuthenticated]);

    useEffect(() => {
        if (authLoading) return;
        let cancelled = false;
        (async () => {
            if (!cancelled) {
                await fetchData();
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [authLoading, fetchData]);

    const activeOrderItem: OrderItem | null = useMemo(() => {
        if (!accessData?.paid_order_items?.length) return null;
        if (selectedOrderItemId) {
            const found = accessData.paid_order_items.find(
                (item) => item.id === selectedOrderItemId
            );
            if (found) return found;
        }
        return accessData.selected_order_item || accessData.paid_order_items[0];
    }, [accessData, selectedOrderItemId]);

    const handleOrderAndPay = () => {
        if (!product) return;
        addToCart(product);
        router.push("/checkout");
    };

    if (authLoading || loading) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-[#f8f7f3]">
                <div className="text-center">
                    <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-2 border-[#e5dfd2] border-t-[#a27b31]" />
                    <p className="text-sm text-gray-600">
                        Loading artist booking...
                    </p>
                </div>
            </main>
        );
    }

    if (error || !product) {
        return (
            <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#f8f7f3] px-5 text-center">
                <h1 className="text-xl font-semibold text-gray-900">
                    {error || "Product not found."}
                </h1>
                <Button
                    type="button"
                    onClick={() => router.back()}
                    className="rounded-xl bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-gray-800"
                >
                    Go Back
                </Button>
            </main>
        );
    }

    if (!isAuthenticated) {
        return (
            <main className="flex min-h-[75vh] items-center justify-center bg-[#f8f7f3] px-5 py-16">
                <div className="max-w-md rounded-2xl border border-[#ebe7de] bg-white p-8 text-center shadow-sm">
                    <span className="inline-block rounded-full bg-[#f5efe0] px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#a27b31]">
                        Artist Consultation
                    </span>
                    <h1 className="mt-4 text-2xl font-semibold text-[#292722]">
                        Sign In to Book an Artist
                    </h1>
                    <p className="mt-3 text-sm leading-6 text-[#777168]">
                        Artist appointment booking for{" "}
                        <strong>{product.product_name}</strong> is available after completing payment via HitPay. Please sign in to verify your order.
                    </p>
                    <div className="mt-6 flex flex-col gap-3">
                        <Button
                            type="button"
                            onClick={() => setIsLoginOpen(true)}
                            className="w-full rounded-xl bg-[#171715] px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-[#a27b31]"
                        >
                            Sign In to Customer Account
                        </Button>
                        <Link
                            href="/products"
                            className="w-full rounded-xl border border-[#ded8cb] px-5 py-3 text-xs font-semibold text-[#666]"
                        >
                            Browse Products
                        </Link>
                    </div>
                </div>

                <CustomerLoginModal
                    isOpen={isLoginOpen}
                    onClose={() => setIsLoginOpen(false)}
                    onSuccess={() => {
                        setIsLoginOpen(false);
                        void fetchData();
                    }}
                />
            </main>
        );
    }

    if (!accessData?.has_access || !activeOrderItem) {
        return (
            <main className="flex min-h-[75vh] items-center justify-center bg-[#f8f7f3] px-5 py-16">
                <div className="max-w-lg rounded-2xl border border-[#ebe7de] bg-white p-8 text-center shadow-sm">
                    <span className="inline-block rounded-full bg-[#f5efe0] px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#a27b31]">
                        Available After Payment
                    </span>

                    <h1 className="mt-4 text-2xl font-semibold text-[#292722]">
                        Complete Payment to Book an Artist
                    </h1>

                    <p className="mt-3 text-sm leading-6 text-[#777168]">
                        This product does not use 3D customization, so you can book an artist consultation directly once your order for{" "}
                        <strong>{product.product_name}</strong> is paid via HitPay.
                    </p>

                    {accessData?.pending_order_number && (
                        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
                            You have an unpaid order (
                            <strong>{accessData.pending_order_number}</strong>) for this product. Complete its HitPay payment in My Orders to unlock artist booking.
                        </div>
                    )}

                    <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
                        <Button
                            type="button"
                            onClick={handleOrderAndPay}
                            className="rounded-xl bg-[#00296b] px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-[#001d4d]"
                        >
                            Order & Pay with HitPay
                        </Button>

                        {accessData?.pending_order_number ? (
                            <Link
                                href="/account?tab=orders"
                                className="rounded-xl border border-[#ded8cb] px-6 py-3.5 text-xs font-semibold text-[#292722] hover:border-[#a27b31]"
                            >
                                Complete Pending Order
                            </Link>
                        ) : (
                            <Link
                                href="/products"
                                className="rounded-xl border border-[#ded8cb] px-6 py-3.5 text-xs font-semibold text-[#292722] hover:border-[#a27b31]"
                            >
                                Back to Products
                            </Link>
                        )}
                    </div>
                </div>
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-[#f8f7f3] pb-16">
            {/* PAID ORDER BANNER */}
            <div className="border-b border-[#ebe7de] bg-white">
                <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                                ✓ Paid via HitPay · Artist Booking Unlocked
                            </span>
                            <span className="text-xs font-semibold text-[#292722]">
                                Order {activeOrderItem.order_number}
                            </span>
                        </div>
                        <p className="mt-1 text-xs text-[#777168]">
                            Non-customizable product — book an artist consultation for engraving, layout, or finishing guidance.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        {accessData.paid_order_items.length > 1 && (
                            <select
                                value={activeOrderItem.id}
                                onChange={(e) =>
                                    setSelectedOrderItemId(
                                        Number(e.target.value)
                                    )
                                }
                                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-gray-800"
                            >
                                {accessData.paid_order_items.map((item) => (
                                    <option key={item.id} value={item.id}>
                                        Order {item.order_number} (Qty{" "}
                                        {item.quantity})
                                    </option>
                                ))}
                            </select>
                        )}

                        <Link
                            href="/account?tab=orders"
                            className="rounded-lg border border-[#ded8cb] px-3.5 py-2 text-xs font-semibold text-[#292722] hover:border-[#a27b31]"
                        >
                            My Orders
                        </Link>
                    </div>
                </div>
            </div>

            <div className="mx-auto mt-8 max-w-[1200px] space-y-6 px-5 sm:px-8">
                {/* PRODUCT CONTEXT CARD */}
                <section className="flex flex-wrap items-center gap-5 rounded-2xl border border-[#ebe7de] bg-white p-5 shadow-sm">
                    <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[#f3f1eb]">
                        {product.product_image ? (
                            <Image
                                src={getImageUrl(product.product_image)}
                                alt={product.product_name}
                                fill
                                unoptimized
                                className="object-contain p-2"
                            />
                        ) : (
                            <div className="flex h-full items-center justify-center text-xs text-gray-400">
                                No image
                            </div>
                        )}
                    </div>

                    <div className="min-w-0 flex-1">
                        <span className="inline-block rounded-full bg-[#f5f2eb] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#99752f]">
                            {product.product_type || "Product"} · Artist Consultation Only
                        </span>
                        <h1 className="mt-2 text-xl font-semibold text-[#292722]">
                            {product.product_name}
                        </h1>
                        <p className="mt-1 text-xs text-[#777168]">
                            Order Quantity: {activeOrderItem.quantity} · 3D self-customization is not applicable for this product. Book an artist appointment below for direct consultation.
                        </p>
                    </div>
                </section>

                <ArtistAppointmentSection
                    orderItem={activeOrderItem}
                    existingAppointments={activeOrderItem.order_appointments || []}
                    onAppointmentCreated={fetchData}
                    allowToggle={false}
                    subtitle="Book an artist consultation for this non-customizable product. Our admin team will assign an artist to your project."
                />
            </div>
        </main>
    );
}
