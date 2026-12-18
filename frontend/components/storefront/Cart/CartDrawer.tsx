
"use client";
import Button from "@/components/ui/Button";

import Image from "next/image";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { resolveMediaUrl } from "@/lib/mediaUrl";
import { useCart } from "./CartContext";

function getProductImage(image?: string | null) {
    return resolveMediaUrl(image, null);
}

function formatPrice(price: string | number) {
    return new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP",
    }).format(Number(price) || 0);
}

export default function CartDrawer() {
    const router = useRouter();

    const {
        cartItems,
        cartCount,
        isCartOpen,
        closeCart,
        removeFromCart,
        updateQuantity,
    } = useCart();

    const subtotal = cartItems.reduce(
        (total, item) =>
            total + (Number(item.product.price) || 0) * item.quantity,
        0
    );

    useEffect(() => {
        if (!isCartOpen) return;

        const previousOverflow = document.body.style.overflow;

        document.body.style.overflow = "hidden";

        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                closeCart();
            }
        };

        document.addEventListener("keydown", handleEscape);

        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener("keydown", handleEscape);
        };
    }, [isCartOpen, closeCart]);

    const handleCheckout = () => {
        closeCart();
        router.push("/checkout");
    };

    return (
        <>
            {/* BACKDROP */}
            <div
                onClick={closeCart}
                aria-hidden="true"
                className={`fixed inset-0 z-[90] bg-black/60 backdrop-blur-[2px] transition-opacity duration-300 ${
                    isCartOpen
                        ? "visible opacity-100"
                        : "invisible opacity-0"
                }`}
            />

            {/* SIDE CART */}
            <aside
                role="dialog"
                aria-modal="true"
                aria-label="Shopping cart"
                aria-hidden={!isCartOpen}
                className={`fixed right-0 top-0 z-[100] flex h-dvh w-full max-w-[440px] flex-col border-l border-white/[0.08] bg-[#101010] shadow-[-15px_0_50px_rgba(0,0,0,0.35)] transition-transform duration-300 ease-in-out ${
                    isCartOpen
                        ? "translate-x-0"
                        : "translate-x-full"
                }`}
            >
                {/* HEADER */}
                <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-5">
                    <div>
                        <h2 className="text-lg font-semibold tracking-wide text-white">
                            Shopping Cart
                        </h2>

                        <p className="mt-1 text-xs text-white/40">
                            {cartCount} {cartCount === 1 ? "item" : "items"} in your cart
                        </p>
                    </div>

                    <Button
                        type="button"
                        onClick={closeCart}
                        aria-label="Close shopping cart"
                        className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] text-white/60 transition-all duration-200 hover:border-[#C6A15B]/50 hover:text-[#D6B77A]"
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M18 6 6 18" />
                            <path d="m6 6 12 12" />
                        </svg>
                    </Button>
                </div>

                {/* CART CONTENT */}
                <div className="flex-1 overflow-y-auto px-6 py-5">
                    {cartItems.length === 0 ? (
                        <div className="flex h-full min-h-[350px] flex-col items-center justify-center text-center">
                            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.025]">
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="34"
                                    height="34"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="#C6A15B"
                                    strokeWidth="1.2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <circle cx="9" cy="21" r="1" />
                                    <circle cx="20" cy="21" r="1" />
                                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                                </svg>
                            </div>

                            <h3 className="text-base font-medium text-white">
                                Your cart is empty
                            </h3>

                            <p className="mt-2 max-w-[250px] text-sm leading-6 text-white/40">
                                Discover our collection and find the perfect award for your occasion.
                            </p>

                            <Button
                                type="button"
                                onClick={() => {
                                    closeCart();
                                    router.push("/products");
                                }}
                                className="mt-7 border-b border-[#C6A15B] pb-1 text-xs font-semibold uppercase tracking-[0.15em] text-[#D6B77A] transition-colors hover:text-white"
                            >
                                Explore Products
                            </Button>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {cartItems.map((item) => {
                                const imageUrl = getProductImage(
                                    item.product.product_image
                                );

                                return (
                                    <div
                                        key={item.product.id}
                                        className="flex gap-4 border-b border-white/[0.07] pb-6"
                                    >
                                        {/* PRODUCT IMAGE */}
                                        <div className="relative h-[100px] w-[100px] shrink-0 overflow-hidden rounded-xl border border-white/[0.08] bg-[#191919]">
                                            {imageUrl ? (
                                                <Image
                                                    src={imageUrl}
                                                    alt={item.product.product_name}
                                                    fill
                                                    unoptimized
                                                    sizes="100px"
                                                    className="object-cover"
                                                />
                                            ) : (
                                                <div className="flex h-full items-center justify-center text-xs text-white/30">
                                                    No image
                                                </div>
                                            )}
                                        </div>

                                        {/* PRODUCT DETAILS */}
                                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                                            <div>
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <h3 className="line-clamp-2 text-sm font-medium leading-5 text-white">
                                                            {item.product.product_name}
                                                        </h3>

                                                        <p className="mt-1 text-xs text-white/40">
                                                            {item.product.product_type}
                                                        </p>
                                                    </div>

                                                    <Button
                                                        type="button"
                                                        onClick={() =>
                                                            removeFromCart(item.product.id)
                                                        }
                                                        aria-label={`Remove ${item.product.product_name}`}
                                                        className="shrink-0 text-white/35 transition-colors hover:text-red-400"
                                                    >
                                                        <svg
                                                            xmlns="http://www.w3.org/2000/svg"
                                                            width="17"
                                                            height="17"
                                                            viewBox="0 0 24 24"
                                                            fill="none"
                                                            stroke="currentColor"
                                                            strokeWidth="1.5"
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                        >
                                                            <path d="M3 6h18" />
                                                            <path d="M8 6V4h8v2" />
                                                            <path d="m19 6-1 14H6L5 6" />
                                                        </svg>
                                                    </Button>
                                                </div>

                                                <p className="mt-2 text-sm font-semibold text-[#D6B77A]">
                                                    {formatPrice(item.product.price)}
                                                </p>
                                            </div>

                                            {/* QUANTITY */}
                                            <div className="mt-3 flex items-center">
                                                <div className="flex h-8 items-center rounded-md border border-white/[0.12]">
                                                    <Button
                                                        type="button"
                                                        aria-label="Decrease quantity"
                                                        onClick={() =>
                                                            updateQuantity(
                                                                item.product.id,
                                                                item.quantity - 1
                                                            )
                                                        }
                                                        className="flex h-full w-8 items-center justify-center text-white/60 transition-colors hover:text-[#D6B77A]"
                                                    >
                                                        −
                                                    </Button>

                                                    <span className="min-w-8 text-center text-xs text-white">
                                                        {item.quantity}
                                                    </span>

                                                    <Button
                                                        type="button"
                                                        aria-label="Increase quantity"
                                                        onClick={() =>
                                                            updateQuantity(
                                                                item.product.id,
                                                                item.quantity + 1
                                                            )
                                                        }
                                                        className="flex h-full w-8 items-center justify-center text-white/60 transition-colors hover:text-[#D6B77A]"
                                                    >
                                                        +
                                                    </Button>
                                                </div>

                                                <span className="ml-auto text-xs font-medium text-white/70">
                                                    {formatPrice(
                                                        Number(item.product.price) *
                                                            item.quantity
                                                    )}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* FOOTER */}
                {cartItems.length > 0 && (
                    <div className="border-t border-white/[0.08] bg-[#0C0C0C] px-6 py-6">
                        <div className="mb-2 flex items-center justify-between">
                            <span className="text-sm text-white/50">
                                Subtotal
                            </span>

                            <span className="text-lg font-semibold text-white">
                                {formatPrice(subtotal)}
                            </span>
                        </div>

                        <p className="mb-5 text-[11px] leading-5 text-white/35">
                            Shipping and other applicable charges will be calculated separately.
                        </p>

                        <Button
                            type="button"
                            onClick={handleCheckout}
                            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#C6A15B] px-5 py-4 text-xs font-bold uppercase tracking-[0.14em] text-[#111111] transition-all duration-300 hover:bg-[#D6B77A] hover:shadow-[0_5px_25px_rgba(198,161,91,0.18)]"
                        >
                            Proceed to Checkout

                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.7"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <path d="M5 12h14" />
                                <path d="m12 5 7 7-7 7" />
                            </svg>
                        </Button>

                        <Button
                            type="button"
                            onClick={closeCart}
                            className="mt-4 w-full text-center text-xs font-medium tracking-wide text-white/45 transition-colors hover:text-[#D6B77A]"
                        >
                            Continue Shopping
                        </Button>
                    </div>
                )}
            </aside>
        </>
    );
}
