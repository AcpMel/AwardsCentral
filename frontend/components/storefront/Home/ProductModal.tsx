
"use client";
import Button from "@/components/ui/Button";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Product } from "@/types/product";
import { resolveMediaUrl } from "@/lib/mediaUrl";
import { useCart } from "../Cart/CartContext";

interface ProductModalProps {
    product: Product | null;
    onClose: () => void;
}

export default function ProductModal({
    product,
    onClose,
}: ProductModalProps) {
    const { addToCart } = useCart();
    const router = useRouter();

    const [addedToCart, setAddedToCart] = useState(false);

    useEffect(() => {
        if (!product) return;

        setAddedToCart(false);

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                onClose();
            }
        };

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [product, onClose]);

    if (!product) return null;

    const formatPrice = (price: number | string) => {
        return new Intl.NumberFormat("en-PH", {
            style: "currency",
            currency: "PHP",
        }).format(Number(price));
    };

    const stockValue = Math.max(0, Number(product.stocks) || 0);
    const isImportOutOfStock = Boolean(product.is_import) && stockValue <= 0;

    const handleAddToCart = () => {
        if (isImportOutOfStock) return;

        addToCart(product);
        setAddedToCart(true);
    };

    const handleCustomize = () => {
        onClose();
        if (product.product_glb) {
            router.push(`/customize/${product.id}`);
        } else {
            router.push(`/book-artist/${product.id}`);
        }
    };

    const createProductSlug = (name: string) => {
        return name
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");
    };

    const handleViewMore = () => {
        onClose();
        router.push(
            `/products/${createProductSlug(product.product_name)}`
        );
    };

    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/80 px-3 py-6 backdrop-blur-md sm:px-6"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="product-modal-title"
                className="relative my-auto w-full max-w-5xl animate-[modalEnter_0.3s_ease-out] overflow-hidden rounded-2xl border border-[#c6a15b]/25 bg-[#111110] text-white shadow-[0_30px_100px_rgba(0,0,0,0.65)]"
                onClick={(event) => event.stopPropagation()}
            >
                {/* TOP ACCENT */}
                <div className="absolute left-0 right-0 top-0 z-20 h-[2px] bg-gradient-to-r from-transparent via-[#c6a15b] to-transparent" />

                {/* CLOSE BUTTON */}
                <Button
                    type="button"
                    onClick={onClose}
                    aria-label="Close product details"
                    className="absolute right-4 top-4 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-black/50 text-xl text-white/70 backdrop-blur-md transition-all duration-300 hover:border-[#c6a15b] hover:bg-[#c6a15b] hover:text-black sm:right-5 sm:top-5"
                >
                    &times;
                </Button>

                <div className="grid md:grid-cols-[1.05fr_0.95fr]">

                    {/* PRODUCT IMAGE */}
                    <div className="relative flex min-h-[300px] items-center justify-center overflow-hidden bg-[#191918] p-7 sm:min-h-[420px] sm:p-12 md:min-h-[570px]">
                        {/* Background decoration */}
                        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(198,161,91,0.09),transparent_65%)]" />

                        <div className="pointer-events-none absolute left-7 top-7 h-12 w-12 border-l border-t border-[#c6a15b]/30 sm:left-10 sm:top-10 sm:h-16 sm:w-16" />

                        <div className="pointer-events-none absolute bottom-7 right-7 h-12 w-12 border-b border-r border-[#c6a15b]/30 sm:bottom-10 sm:right-10 sm:h-16 sm:w-16" />

                        {/* Image */}
                        <div className="relative z-10 flex h-full w-full items-center justify-center">
                            {product.product_image ? (
                                <Image
                                    src={
                                        resolveMediaUrl(
                                            product.product_image
                                        ) || ""
                                    }
                                    alt={product.product_name}
                                    width={700}
                                    height={700}
                                    priority
                                    unoptimized
                                    className="max-h-[290px] w-full object-contain drop-shadow-[0_20px_35px_rgba(0,0,0,0.35)] transition-transform duration-700 hover:scale-[1.04] sm:max-h-[400px] md:max-h-[470px]"
                                />
                            ) : (
                                <div className="flex flex-col items-center gap-3 text-center">
                                    <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1"
                                        className="h-14 w-14 text-white/20"
                                    >
                                        <rect x="3" y="3" width="18" height="18" rx="2" />
                                        <circle cx="8.5" cy="8.5" r="1.5" />
                                        <path d="m21 15-5-5L5 21" />
                                    </svg>

                                    <p className="text-xs text-white/40">
                                        Product image unavailable
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Image label */}
                        <div className="absolute bottom-5 left-0 right-0 z-10 text-center">
                            <span className="text-[9px] font-medium uppercase tracking-[0.3em] text-[#c6a15b]/70">
                                Awards Central Collection
                            </span>
                        </div>
                    </div>

                    {/* PRODUCT INFORMATION */}
                    <div className="flex flex-col px-6 py-8 sm:px-10 sm:py-10 md:px-11 md:py-14">

                        {/* CATEGORY */}
                        <div className="mb-5 flex items-center gap-3">
                            <span className="h-px w-7 bg-[#c6a15b]" />

                            <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[#c6a15b]">
                                {product.product_type || "Featured Product"}
                            </p>
                        </div>

                        {/* PRODUCT NAME */}
                        <h2
                            id="product-modal-title"
                            className="max-w-lg font-serif text-3xl font-medium leading-tight tracking-tight text-[#f4f1e9] sm:text-4xl lg:text-[42px]"
                        >
                            {product.product_name}
                        </h2>

                        {/* PRICE */}
                        <div className="mt-7 border-b border-white/10 pb-7">
                            <p className="mb-2 text-[9px] font-semibold uppercase tracking-[0.22em] text-[#99958c]">
                                Product Price
                            </p>

                            <p className="font-serif text-3xl font-medium tracking-tight text-[#d6b574] sm:text-4xl">
                                {formatPrice(product.price)}
                            </p>
                        </div>

                        {/* DESCRIPTION */}
                        <div className="mt-7">
                            <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#c6a15b]">
                                About This Product
                            </p>

                            <p className="max-h-32 overflow-y-auto whitespace-pre-line pr-2 text-[13px] leading-7 text-[#aaa69d] [scrollbar-width:thin] [scrollbar-color:#5a4a2c_transparent]">
                                {product.product_description ||
                                    "A thoughtfully crafted recognition piece designed to celebrate achievements and meaningful milestones."}
                            </p>
                        </div>

                        {/* STOCK STATUS */}
                        <div className="mt-7 flex items-center justify-between border-y border-white/10 py-4">
                            <div className="flex items-center gap-3">
                                <span
                                    className={`h-2 w-2 rounded-full ${
                                        isImportOutOfStock
                                            ? "bg-red-400"
                                            : stockValue > 0 && stockValue <= 5
                                                ? "bg-amber-400"
                                                : "bg-emerald-400"
                                    }`}
                                />

                                <span className="text-xs text-[#aaa69d]">
                                    {isImportOutOfStock
                                        ? "Currently unavailable — Contact us"
                                        : stockValue > 0 && stockValue <= 5
                                            ? "Limited availability"
                                            : "Available"}
                                </span>
                            </div>

                            <span className="text-xs font-medium text-[#e8e5df]">
                                {stockValue > 0
                                    ? `${stockValue} in stock`
                                    : isImportOutOfStock
                                      ? "Contact us"
                                      : "Instock"}
                            </span>
                        </div>

                        {/* ACTION BUTTONS */}
                        <div className="mt-7 space-y-3">

                            {/* CUSTOMIZE OR BOOK ARTIST */}
                            <Button
                                type="button"
                                onClick={handleCustomize}
                                disabled={isImportOutOfStock}
                                title={
                                    isImportOutOfStock
                                        ? "Unavailable while imported item is out of stock"
                                        : product.product_glb
                                          ? "Customization unlocks after HitPay payment"
                                          : "Book an online artist appointment after HitPay payment"
                                }
                                className="group flex w-full items-center justify-between border border-[#c6a15b]/60 bg-transparent px-5 py-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#d6b574] transition-all duration-300 hover:border-[#d6b574] hover:bg-[#c6a15b]/10 disabled:cursor-not-allowed disabled:border-white/15 disabled:text-white/35 disabled:hover:bg-transparent"
                            >
                                <span>
                                    {product.product_glb
                                        ? "Customize (After Payment)"
                                        : "Book an Artist (After Payment)"}
                                </span>

                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.6"
                                    className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                                >
                                    <path d="M5 12h14M13 6l6 6-6 6" />
                                </svg>
                            </Button>

                            {/* ADD TO CART OR CONTACT US (SINGLE BUTTON) */}
                            {isImportOutOfStock ? (
                                <Link
                                    href="/contact"
                                    onClick={onClose}
                                    className="flex w-full items-center justify-between bg-[#d6b574] px-5 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#17140e] transition-all duration-300 hover:bg-[#e6c987]"
                                >
                                    <span>Contact Us</span>
                                    <span>→</span>
                                </Link>
                            ) : (
                                <Button
                                    type="button"
                                    onClick={handleAddToCart}
                                    className="group flex w-full items-center justify-between bg-[#d6b574] px-5 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#17140e] transition-all duration-300 hover:bg-[#e6c987]"
                                >
                                    <span>
                                        {addedToCart
                                            ? "Add Another"
                                            : "Add to Cart"}
                                    </span>

                                    <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.6"
                                        className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                                    >
                                        <path d="M3 3h2l2.4 12.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.6L21 8H6" />
                                        <circle cx="10" cy="21" r="1" />
                                        <circle cx="18" cy="21" r="1" />
                                    </svg>
                                </Button>
                            )}

                            {/* CART CONFIRMATION */}
                            {addedToCart && (
                                <div
                                    role="status"
                                    className="flex items-center gap-2 border border-emerald-500/20 bg-emerald-500/[0.07] px-4 py-3 text-xs text-emerald-300 animate-[modalEnter_0.25s_ease-out]"
                                >
                                    <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        className="h-4 w-4 shrink-0"
                                    >
                                        <path d="m5 12 4 4L19 6" />
                                    </svg>

                                    <span>
                                        Successfully added to your cart.
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* VIEW MORE */}
                        <Button
                            type="button"
                            onClick={handleViewMore}
                            className="group mt-6 flex w-full items-center justify-center gap-3 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#99958c] transition-colors duration-300 hover:text-[#d6b574]"
                        >
                            View Full Product Details

                            <span className="transition-transform duration-300 group-hover:translate-x-1">
                                →
                            </span>
                        </Button>

                        {/* FOOTER */}
                        <div className="mt-auto pt-8 text-center">
                            <p className="text-[8px] uppercase tracking-[0.3em] text-white/25">
                                Crafted for recognition. Made to be remembered.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* ENTRANCE ANIMATION */}
            <style jsx>{`
                @keyframes modalEnter {
                    from {
                        opacity: 0;
                        transform: translateY(14px) scale(0.985);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0) scale(1);
                    }
                }
            `}</style>
        </div>
    );
}
