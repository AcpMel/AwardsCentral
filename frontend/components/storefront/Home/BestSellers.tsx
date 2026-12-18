
"use client";
import Button from "@/components/ui/Button";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import type { Product } from "@/types/product";
import { getBestSellerProducts } from "@/services/product.service";

import ProductModal from "./ProductModal";
import CustomerLoginModal from "@/components/auth/CustomerLoginModal";
import { useCustomerAuth } from "@/components/auth/hooks/useCustomerAuth";
import { resolveMediaUrl } from "@/lib/mediaUrl";

export default function BestSellers() {
    const sliderRef = useRef<HTMLDivElement>(null);
    const router = useRouter();

    const { isAuthenticated, isLoading: authLoading } = useCustomerAuth();

    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedProduct, setSelectedProduct] =
        useState<Product | null>(null);

    const [loginOpen, setLoginOpen] = useState(false);

    const [scrollProgress, setScrollProgress] = useState(0);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);

    useEffect(() => {
        async function fetchProducts() {
            try {
                setLoading(true);
                setError(null);

                const data = await getBestSellerProducts();
                setProducts(data);
            } catch (err) {
                console.error("Failed to load best sellers:", err);
                setError("Unable to load best seller products.");
            } finally {
                setLoading(false);
            }
        }

        fetchProducts();
    }, []);

    const updateScrollState = useCallback(() => {
        const slider = sliderRef.current;
        if (!slider) return;

        const maxScroll = slider.scrollWidth - slider.clientWidth;

        setCanScrollLeft(slider.scrollLeft > 2);
        setCanScrollRight(slider.scrollLeft < maxScroll - 2);

        setScrollProgress(
            maxScroll > 0
                ? (slider.scrollLeft / maxScroll) * 100
                : 0
        );
    }, []);

    useEffect(() => {
        const slider = sliderRef.current;
        if (!slider) return;

        updateScrollState();

        const resizeObserver = new ResizeObserver(updateScrollState);
        resizeObserver.observe(slider);

        return () => resizeObserver.disconnect();
    }, [products, updateScrollState]);

    const handleViewAllProducts = () => {
        if (authLoading) return;

        if (!isAuthenticated) {
            setLoginOpen(true);
            return;
        }

        router.push("/products");
    };

    const handleLoginSuccess = () => {
        setLoginOpen(false);
        router.push("/products");
    };

    const scrollProducts = (direction: "left" | "right") => {
        const slider = sliderRef.current;
        if (!slider) return;

        const firstCard = slider.querySelector<HTMLElement>(
            "[data-product-card]"
        );

        const cardWidth = firstCard?.offsetWidth ?? 280;
        const gap = 24;

        slider.scrollBy({
            left:
                direction === "left"
                    ? -(cardWidth + gap) * 2
                    : (cardWidth + gap) * 2,
            behavior: "smooth",
        });
    };

    const formatPrice = (price: number | string) =>
        new Intl.NumberFormat("en-PH", {
            style: "currency",
            currency: "PHP",
        }).format(Number(price));

    return (
        <>
            <section className="relative overflow-hidden bg-[#080808] py-20 text-white md:py-28">
                {/* SUBTLE LUXURY AMBIENT GLOW */}
                <div className="pointer-events-none absolute -top-24 left-1/2 h-80 w-[680px] -translate-x-1/2 rounded-full bg-[#c6a15b]/[0.06] blur-3xl" />

                <div className="relative mx-auto max-w-[1600px]">

                    {/* SECTION HEADER */}
                    <div className="mb-12 flex flex-col justify-between gap-7 px-5 sm:flex-row sm:items-end sm:px-8 lg:px-16">
                        <div>
                            <div className="mb-5 flex items-center gap-3">
                                <span className="h-px w-8 bg-[#c6a15b]" />

                                <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[#c6a15b] sm:text-[11px]">
                                    Selected for you
                                </p>
                            </div>

                            <h2 className="font-serif text-4xl font-medium tracking-tight text-white sm:text-5xl lg:text-[56px]">
                                Best Sellers
                            </h2>

                            <p className="mt-5 max-w-md text-sm leading-7 text-[#99958c]">
                                Discover customer favorites, thoughtfully
                                selected to celebrate life&apos;s most meaningful
                                achievements.
                            </p>
                        </div>

                        <Button
                            type="button"
                            onClick={handleViewAllProducts}
                            disabled={authLoading}
                            className="group inline-flex w-fit items-center gap-5 border-b border-[#a27b31] pb-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white transition-colors duration-300 hover:text-[#c6a15b] disabled:cursor-wait disabled:opacity-50"
                        >
                            View All Products

                            <span className="text-base transition-transform duration-300 group-hover:translate-x-1.5">
                                →
                            </span>
                        </Button>
                    </div>

                    {/* LOADING */}
                    {loading && (
                        <div className="grid grid-cols-2 gap-5 px-5 sm:grid-cols-3 sm:px-8 lg:grid-cols-6 lg:px-16">
                            {Array.from({ length: 6 }).map((_, index) => (
                                <div key={index} className="animate-pulse">
                                    <div className="aspect-square rounded-sm bg-[#1a1a1a]" />
                                    <div className="mt-4 h-3 w-1/3 bg-[#1a1a1a]" />
                                    <div className="mt-3 h-4 w-4/5 bg-[#1a1a1a]" />
                                </div>
                            ))}
                        </div>
                    )}

                    {/* ERROR */}
                    {!loading && error && (
                        <div className="mx-5 border border-white/10 bg-[#111111] px-6 py-12 text-center text-sm text-red-400 sm:mx-8 lg:mx-16">
                            {error}
                        </div>
                    )}

                    {/* EMPTY */}
                    {!loading && !error && products.length === 0 && (
                        <div className="mx-5 bg-[#111111] px-6 py-16 text-center sm:mx-8 lg:mx-16">
                            <p className="font-serif text-2xl text-white">
                                No products available yet
                            </p>

                            <p className="mt-2 text-sm text-[#99958c]">
                                Please check back soon for our latest collections.
                            </p>
                        </div>
                    )}

                    {/* PRODUCT CAROUSEL */}
                    {!loading && !error && products.length > 0 && (
                        <>
                            <div
                                ref={sliderRef}
                                onScroll={updateScrollState}
                                className="flex snap-x snap-mandatory gap-6 overflow-x-auto scroll-smooth px-5 pb-5 scrollbar-hide sm:px-8 lg:px-16"
                                style={{
                                    scrollbarWidth: "none",
                                    msOverflowStyle: "none",
                                }}
                            >
                                {products.map((product) => (
                                    <div
                                        key={product.id}
                                        data-product-card
                                        className="w-[72%] flex-none snap-start sm:w-[40%] md:w-[30%] lg:w-[calc(20%-19.2px)]"
                                    >
                                        <Button
                                            type="button"
                                            onClick={() =>
                                                setSelectedProduct(product)
                                            }
                                            aria-label={`View ${product.product_name}`}
                                            className="group block w-full rounded-2xl border border-white/[0.08] bg-[#111110] p-3.5 text-left transition-all duration-300 hover:-translate-y-1 hover:border-[#c6a15b]/50 hover:bg-[#151412] hover:shadow-[0_18px_40px_rgba(0,0,0,0.55)]"
                                        >
                                            {/* PRODUCT IMAGE */}
                                            <div className="relative aspect-square overflow-hidden rounded-xl bg-gradient-to-b from-[#1d1c19] to-[#121210]">
                                                {product.is_customizable && (
                                                    <span className="absolute left-3 top-3 z-10 rounded-full border border-[#c6a15b]/40 bg-black/70 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[#e6c77e] backdrop-blur-sm">
                                                        Personalized
                                                    </span>
                                                )}
                                                {product.product_image ? (
                                                    <Image
                                                        src={
                                                            resolveMediaUrl(
                                                                product.product_image
                                                            ) || ""
                                                        }
                                                        alt={product.product_name}
                                                        fill
                                                        sizes="(max-width: 640px) 72vw, (max-width: 1024px) 40vw, 20vw"
                                                        unoptimized
                                                        className="object-contain p-3 transition-transform duration-700 ease-out group-hover:scale-[1.07]"
                                                    />
                                                ) : (
                                                    <div className="flex h-full items-center justify-center text-xs text-[#777]">
                                                        Product image unavailable
                                                    </div>
                                                )}

                                                {/* IMAGE HOVER OVERLAY */}
                                                <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/80 via-black/15 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100">
                                                    <div className="flex w-full items-center justify-between px-4 py-4 text-white">
                                                        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#e6c77e]">
                                                            Quick View
                                                        </span>

                                                        <span className="text-base text-[#e6c77e] transition-transform duration-300 group-hover:translate-x-1">
                                                            →
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* PRODUCT INFORMATION */}
                                            <div className="px-1.5 pb-1 pt-4">
                                                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#c6a15b]">
                                                    {product.product_type}
                                                </p>

                                                <h3 className="line-clamp-2 min-h-[42px] text-[13px] font-medium leading-5 text-[#efede8] transition-colors duration-300 group-hover:text-[#e6c77e] sm:text-sm">
                                                    {product.product_name}
                                                </h3>

                                                <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
                                                    <p className="text-sm font-semibold tracking-tight text-white">
                                                        {formatPrice(product.price)}
                                                    </p>

                                                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#c6a15b] transition-transform duration-300 group-hover:translate-x-1">
                                                        View →
                                                    </span>
                                                </div>
                                            </div>
                                        </Button>
                                    </div>
                                ))}
                            </div>

                            {/* CAROUSEL FOOTER */}
                            <div className="mt-7 flex items-center gap-5 px-5 sm:px-8 lg:px-16">

                                {/* PROGRESS BAR */}
                                <div
                                    className="h-px flex-1 overflow-hidden bg-white/15"
                                    role="progressbar"
                                    aria-label="Product carousel position"
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-valuenow={Math.round(scrollProgress)}
                                >
                                    <div
                                        className="h-full bg-[#c6a15b] transition-[width] duration-150"
                                        style={{
                                            width: `${Math.max(8, scrollProgress)}%`,
                                        }}
                                    />
                                </div>

                                {/* CAROUSEL CONTROLS */}
                                <div className="flex shrink-0 items-center gap-2">
                                    <Button
                                        type="button"
                                        onClick={() => scrollProducts("left")}
                                        disabled={!canScrollLeft}
                                        aria-label="Previous products"
                                        className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 text-lg text-white transition-all duration-300 hover:border-[#c6a15b] hover:bg-[#c6a15b] hover:text-black disabled:cursor-not-allowed disabled:opacity-30"
                                    >
                                        ‹
                                    </Button>

                                    <Button
                                        type="button"
                                        onClick={() => scrollProducts("right")}
                                        disabled={!canScrollRight}
                                        aria-label="Next products"
                                        className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 text-lg text-white transition-all duration-300 hover:border-[#c6a15b] hover:bg-[#c6a15b] hover:text-black disabled:cursor-not-allowed disabled:opacity-30"
                                    >
                                        ›
                                    </Button>
                                </div>
                            </div>
                        </>
                    )}
                </div>

                <ProductModal
                    product={selectedProduct}
                    onClose={() => setSelectedProduct(null)}
                />
            </section>

            {/* CUSTOMER LOGIN / REGISTRATION MODAL */}
            <CustomerLoginModal
                isOpen={loginOpen}
                onClose={() => setLoginOpen(false)}
                onSuccess={handleLoginSuccess}
            />
        </>
    );
}
