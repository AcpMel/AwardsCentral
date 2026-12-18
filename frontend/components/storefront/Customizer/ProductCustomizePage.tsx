"use client";
import Button from "@/components/ui/Button";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

import type { Product } from "@/types/product";
import type { CustomizationAccessResponse, OrderItem } from "@/types/order";
import { getProductById } from "@/services/product.service";
import { orderService } from "@/services/order.service";
import { useCustomerAuth } from "@/components/auth/hooks/useCustomerAuth";
import CustomerLoginModal from "@/components/auth/CustomerLoginModal";
import { useCart } from "@/components/storefront/Cart/CartContext";
import BookArtistPage from "@/components/storefront/Appointments/BookArtistPage";
import { showNotificationModal } from "@/components/ui/NotificationModalProvider";
import ProductCustomizer, {
    type ProductCustomization as CanvasCustomization,
} from "./ProductCustomizer";

interface Props {
    productId: string;
}

export default function ProductCustomizePage({ productId }: Props) {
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

    // Customization save state
    const [customizationName, setCustomizationName] = useState("");
    const [savedCustomizationId, setSavedCustomizationId] = useState<
        number | undefined
    >(undefined);
    const [saveMessage, setSaveMessage] = useState("");
    const [saveError, setSaveError] = useState("");
    const [savingCustomization, setSavingCustomization] = useState(false);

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
                const latestCust =
                    access.selected_order_item.customizations?.[0];
                if (latestCust) {
                    setSavedCustomizationId(latestCust.id);
                    setCustomizationName(
                        latestCust.customization_name ||
                            `${productResult.product_name} Design`
                    );
                } else {
                    setSavedCustomizationId(undefined);
                    setCustomizationName(
                        `${productResult.product_name} Custom Design`
                    );
                }
            }
            setError("");
        } catch (err) {
            console.error("Product customization load error:", err);
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load customization workspace."
            );
        } finally {
            setLoading(false);
        }
    }, [productId, orderItemParam, isAuthenticated]);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");
        await fetchData();
    }, [fetchData]);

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

    const handleOrderItemChange = (newItemId: number) => {
        setSelectedOrderItemId(newItemId);
        const found = accessData?.paid_order_items.find(
            (item) => item.id === newItemId
        );
        if (found) {
            const latestCust = found.customizations?.[0];
            setSavedCustomizationId(latestCust?.id);
            setCustomizationName(
                latestCust?.customization_name ||
                    `${product?.product_name || "Product"} Custom Design`
            );
        }
    };

    const handleOrderAndPay = () => {
        if (!product) return;
        addToCart(product);
        router.push("/checkout");
    };

    const handleSaveCustomization = async (
        canvasData: CanvasCustomization,
        previewBlob?: Blob | null
    ) => {
        if (!product || !activeOrderItem) return;

        setSavingCustomization(true);
        setSaveMessage("");
        setSaveError("");

        try {
            const saved = await orderService.saveCustomization({
                id: savedCustomizationId,
                product: product.id,
                order_item: activeOrderItem.id,
                order_number: activeOrderItem.order_number,
                customization_name:
                    customizationName.trim() ||
                    `${product.product_name} Custom Design`,
                design_data: canvasData as unknown as Record<string, unknown>,
                previewBlob,
                submit: true,
            });
            setSavedCustomizationId(saved.id);
            const msg = `Customization "${saved.customization_name}" and preview image saved for Order ${activeOrderItem.order_number || ""}.`;
            setSaveMessage(msg);
            showNotificationModal({
                tone: "success",
                title: "Customization Saved",
                message: msg,
            });
            await loadData();
        } catch (err) {
            const errMsg =
                err instanceof Error
                    ? err.message
                    : "Unable to save your customization.";
            setSaveError(errMsg);
            showNotificationModal({
                tone: "error",
                title: "Save Failed",
                message: errMsg,
            });
        } finally {
            setSavingCustomization(false);
        }
    };

    if (authLoading || loading) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-[#f8f7f3]">
                <div className="text-center">
                    <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-2 border-[#e5dfd2] border-t-[#a27b31]" />
                    <p className="text-sm text-gray-600">
                        Verifying customization access...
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

    // Non-customizable product: render the Book an Artist Only flow
    if (!product.product_glb) {
        return <BookArtistPage productId={productId} />;
    }

    // GATE 1: Customer must be logged in
    if (!isAuthenticated) {
        return (
            <main className="flex min-h-[75vh] items-center justify-center bg-[#f8f7f3] px-5 py-16">
                <div className="max-w-md rounded-2xl border border-[#ebe7de] bg-white p-8 text-center shadow-sm">
                    <span className="inline-block rounded-full bg-[#f5efe0] px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#a27b31]">
                        Payment-Protected Workspace
                    </span>
                    <h1 className="mt-4 text-2xl font-semibold text-[#292722]">
                        Sign In to Access Customization
                    </h1>
                    <p className="mt-3 text-sm leading-6 text-[#777168]">
                        Product customization and online artist appointments are unlocked after completing payment for{" "}
                        <strong>{product.product_name}</strong>. Please sign in to verify your paid order.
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
                        void loadData();
                    }}
                />
            </main>
        );
    }

    // GATE 2: Customer must have a paid order for this product
    if (!accessData?.has_access || !activeOrderItem) {
        return (
            <main className="flex min-h-[75vh] items-center justify-center bg-[#f8f7f3] px-5 py-16">
                <div className="max-w-lg rounded-2xl border border-[#ebe7de] bg-white p-8 text-center shadow-sm">
                    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#f5efe0] text-[#a27b31]">
                        <svg
                            className="h-6 w-6"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.7"
                        >
                            <rect x="4" y="10" width="16" height="11" rx="2" />
                            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                        </svg>
                    </div>

                    <span className="inline-block rounded-full bg-[#f5efe0] px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#a27b31]">
                        Available After Payment
                    </span>

                    <h1 className="mt-4 text-2xl font-semibold text-[#292722]">
                        Complete Payment to Unlock Customization
                    </h1>

                    <p className="mt-3 text-sm leading-6 text-[#777168]">
                        3D product customization and online artist appointment booking for{" "}
                        <strong>{product.product_name}</strong> can only be accessed after completing payment via HitPay.
                    </p>

                    {accessData?.pending_order_number && (
                        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
                            You have an unpaid order (
                            <strong>{accessData.pending_order_number}</strong>) for this product. Complete its HitPay payment in My Orders to unlock customization.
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
        <div className="min-h-screen bg-[#f8f7f3] pb-16">
            {/* PAID ORDER & PROJECT CONTEXT BANNER */}
            <div className="border-b border-[#ebe7de] bg-white">
                <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                                ✓ Paid via HitPay · Customization Unlocked
                            </span>
                            <span className="text-xs font-semibold text-[#292722]">
                                Order {activeOrderItem.order_number}
                            </span>
                        </div>
                        <p className="mt-1 text-xs text-[#777168]">
                            Design your product below, save your customization, and optionally book an online artist appointment for your project.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        {accessData.paid_order_items.length > 1 && (
                            <select
                                value={activeOrderItem.id}
                                onChange={(e) =>
                                    handleOrderItemChange(Number(e.target.value))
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

            {/* CUSTOMIZATION NAME & SAVE STATUS */}
            <div className="mx-auto max-w-[1440px] px-5 pt-5 sm:px-8">
                <div className="rounded-xl border border-[#ebe7de] bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="min-w-[240px] flex-1">
                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                                Customization / Project Name
                            </label>
                            <input
                                type="text"
                                value={customizationName}
                                onChange={(e) =>
                                    setCustomizationName(e.target.value)
                                }
                                placeholder="e.g. Leadership Excellence Award 2026"
                                className="mt-1.5 w-full max-w-md rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none focus:border-[#a27b31]"
                            />
                        </div>

                        {savingCustomization && (
                            <span className="text-xs font-medium text-[#a27b31]">
                                Saving customization...
                            </span>
                        )}
                    </div>

                    {saveMessage && (
                        <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700">
                            {saveMessage}
                        </div>
                    )}
                    {saveError && (
                        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                            {saveError}
                        </div>
                    )}

                    {activeOrderItem.customizations?.[0]?.preview_image && (
                        <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-[#ebe7de] bg-[#faf9f6] p-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={activeOrderItem.customizations[0].preview_image}
                                alt={
                                    activeOrderItem.customizations[0]
                                        .customization_name ||
                                    "Saved customization preview"
                                }
                                className="h-20 w-20 rounded-lg border border-gray-200 bg-white object-contain"
                            />
                            <div className="min-w-0 flex-1 text-xs">
                                <p className="font-semibold text-[#292722]">
                                    Saved Customization Image
                                </p>
                                <p className="mt-0.5 text-[#777168]">
                                    Attached to Order{" "}
                                    {activeOrderItem.order_number} and visible in your order history.
                                </p>
                                <a
                                    href={
                                        activeOrderItem.customizations[0]
                                            .preview_image
                                    }
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    download
                                    className="mt-1.5 inline-block font-semibold text-[#a27b31] hover:underline"
                                >
                                    Open / Download Image →
                                </a>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* 3D PRODUCT CUSTOMIZER */}
            <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
                <ProductCustomizer
                    product={product}
                    onSave={handleSaveCustomization}
                />
            </div>

        </div>
    );
}
