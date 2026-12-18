"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useCustomerAuth } from "@/components/auth/hooks/useCustomerAuth";
import { orderService } from "@/services/order.service";
import type { Order, OrderItem } from "@/types/order";

export default function CustomizeLandingPage() {
    const { isAuthenticated, isLoading: authLoading } = useCustomerAuth();
    const [paidCustomItems, setPaidCustomItems] = useState<
        { order: Order; item: OrderItem }[]
    >([]);
    const [fetched, setFetched] = useState(false);

    useEffect(() => {
        if (authLoading || !isAuthenticated) return;

        let cancelled = false;

        async function loadPaidItems() {
            try {
                const orders = await orderService.getMyOrders();
                if (cancelled) return;
                const items: { order: Order; item: OrderItem }[] = [];
                for (const order of orders) {
                    if (order.payment_status === "completed") {
                        for (const item of order.items) {
                            if (item.is_customizable || item.product_glb) {
                                items.push({ order, item });
                            }
                        }
                    }
                }
                setPaidCustomItems(items);
            } catch (err) {
                console.error("Failed to load customizable orders:", err);
            } finally {
                if (!cancelled) {
                    setFetched(true);
                }
            }
        }

        void loadPaidItems();

        return () => {
            cancelled = true;
        };
    }, [authLoading, isAuthenticated]);

    const loading = !authLoading && isAuthenticated && !fetched;

    if (authLoading || loading) {
        return (
            <main className="flex min-h-[70vh] items-center justify-center bg-[#f8f7f3]">
                <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-[#e5dfd2] border-t-[#a27b31]" />
            </main>
        );
    }

    return (
        <main className="min-h-[75vh] bg-[#f8f7f3] px-5 py-16 sm:px-8">
            <div className="mx-auto max-w-4xl">
                <div className="rounded-2xl border border-[#ebe7de] bg-white p-8 shadow-sm">
                    <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#a27b31]">
                        3D Customization Studio
                    </p>
                    <h1 className="mt-2 text-3xl font-semibold text-[#292722]">
                        Product Customization & Artist Appointments
                    </h1>
                    <p className="mt-2 text-sm leading-6 text-[#777168]">
                        Product customization and artist consultation booking are unlocked immediately after completing payment via HitPay for a customizable award.
                    </p>

                    {!isAuthenticated ? (
                        <div className="mt-6 rounded-xl border border-[#eeeae2] bg-[#faf9f6] p-6 text-sm text-[#666]">
                            Please sign in and complete checkout on any customizable product to unlock the 3D customizer.
                            <div className="mt-4">
                                <Link
                                    href="/products"
                                    className="inline-flex rounded-xl bg-[#171715] px-5 py-3 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#a27b31]"
                                >
                                    Browse Customizable Products
                                </Link>
                            </div>
                        </div>
                    ) : paidCustomItems.length === 0 ? (
                        <div className="mt-6 rounded-xl border border-dashed border-[#ded8cb] bg-[#faf9f6] p-8 text-center">
                            <p className="text-sm font-medium text-[#292722]">
                                No paid customizable items yet
                            </p>
                            <p className="mt-1 text-xs text-[#8d887e]">
                                Add a customizable trophy, plaque, or medal to your cart and pay with HitPay to unlock its 3D customization studio.
                            </p>
                            <div className="mt-5 flex flex-wrap justify-center gap-3">
                                <Link
                                    href="/products"
                                    className="rounded-xl bg-[#171715] px-5 py-3 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#a27b31]"
                                >
                                    Explore Products
                                </Link>
                                <Link
                                    href="/account?tab=orders"
                                    className="rounded-xl border border-[#ded8cb] px-5 py-3 text-xs font-semibold text-[#292722]"
                                >
                                    View My Orders
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <div className="mt-6 space-y-3">
                            <h2 className="text-sm font-semibold text-[#292722]">
                                Your Unlocked Customizable Items
                            </h2>
                            {paidCustomItems.map(({ order, item }) => (
                                <div
                                    key={item.id}
                                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#ebe7de] bg-[#faf9f6] p-4"
                                >
                                    <div>
                                        <p className="text-sm font-semibold text-[#292722]">
                                            {item.product_name}
                                        </p>
                                        <p className="mt-0.5 text-xs text-[#777168]">
                                            Order {order.order_number} · Qty{" "}
                                            {item.quantity} ·{" "}
                                            {item.customizations.length > 0
                                                ? "Design saved"
                                                : "Ready to customize"}
                                        </p>
                                    </div>
                                    <Link
                                        href={`/customize/${item.product}?order_item=${item.id}`}
                                        className="rounded-xl bg-[#171715] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#a27b31]"
                                    >
                                        Open Customizer →
                                    </Link>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </main>
    );
}
