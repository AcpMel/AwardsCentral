"use client";
import Button from "@/components/ui/Button";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";

import type { Product } from "@/types/product";
import { resolveMediaUrl } from "@/lib/mediaUrl";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";

function getProducts(data: unknown): Product[] {
    if (Array.isArray(data)) return data as Product[];
    if (data && typeof data === "object" && "results" in data) {
        const results = (data as { results?: unknown }).results;
        return Array.isArray(results) ? results as Product[] : [];
    }
    return [];
}

function productSlug(name: string) {
    return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export default function CustomizableProducts() {
    const sliderRef = useRef<HTMLDivElement>(null);
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);

    useEffect(() => {
        let active = true;
        async function loadProducts() {
            try {
                const response = await fetch(`${API_URL.replace(/\/+$/, "")}/products/`, {
                    headers: { Accept: "application/json" },
                    cache: "no-store",
                });
                if (!response.ok) throw new Error("Unable to load customizable products.");
                const data: unknown = await response.json();
                if (active) setProducts(getProducts(data).filter(product => product.is_customizable));
            } catch (error) {
                console.error("Customizable products error:", error);
            } finally {
                if (active) setLoading(false);
            }
        }
        void loadProducts();
        return () => { active = false; };
    }, []);

    const updateScrollControls = useCallback(() => {
        const slider = sliderRef.current;
        if (!slider) return;
        setCanScrollLeft(slider.scrollLeft > 2);
        setCanScrollRight(slider.scrollLeft < slider.scrollWidth - slider.clientWidth - 2);
    }, []);

    useEffect(() => {
        const slider = sliderRef.current;
        if (!slider) return;
        updateScrollControls();
        const observer = new ResizeObserver(updateScrollControls);
        observer.observe(slider);
        return () => observer.disconnect();
    }, [products, updateScrollControls]);

    function scroll(direction: "left" | "right") {
        const slider = sliderRef.current;
        if (!slider) return;
        const card = slider.querySelector<HTMLElement>("[data-custom-product]");
        slider.scrollBy({
            left: (card?.offsetWidth ?? 280) * (direction === "left" ? -1 : 1),
            behavior: "smooth",
        });
    }

    return (
        <section className="relative overflow-hidden bg-[#111110] py-20 text-white md:py-24">
            <div className="pointer-events-none absolute -top-24 left-1/2 h-80 w-[680px] -translate-x-1/2 rounded-full bg-[#c6a15b]/[0.06] blur-3xl" />
            <div className="relative mx-auto max-w-[1600px]">
                <div className="mb-10 flex flex-col justify-between gap-6 px-5 sm:flex-row sm:items-end sm:px-8 lg:px-16">
                    <div>
                        <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.3em] text-[#c6a15b] sm:text-[11px]">
                            Made personal
                        </p>
                        <h2 className="font-serif text-4xl font-medium tracking-tight sm:text-5xl">
                            Make It Your Own
                        </h2>
                        <p className="mt-5 max-w-md text-sm leading-7 text-[#99958c]">
                            Personalize an award to celebrate a person, a team, or a milestone.
                        </p>
                    </div>
                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                        <Link href="/products?customizable=true" className="group inline-flex w-fit items-center gap-4 border-b border-[#a27b31] pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white transition-colors hover:text-[#c6a15b]">View All Customizable Products <span aria-hidden="true" className="text-base transition-transform group-hover:translate-x-1">→</span></Link>
                        <div className="hidden gap-2 md:flex">
                        <Button type="button" onClick={() => scroll("left")} disabled={!canScrollLeft} aria-label="Previous customizable products" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-xl transition hover:border-[#c6a15b] hover:bg-[#c6a15b] hover:text-black disabled:opacity-30">‹</Button>
                        <Button type="button" onClick={() => scroll("right")} disabled={!canScrollRight} aria-label="Next customizable products" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-xl transition hover:border-[#c6a15b] hover:bg-[#c6a15b] hover:text-black disabled:opacity-30">›</Button>
                    </div>
                </div>
                </div>

                {loading ? (
                    <div className="flex gap-5 overflow-hidden px-5 sm:px-8 lg:px-16">
                        {[0, 1, 2, 3].map(item => <div key={item} className="w-[76%] flex-none animate-pulse sm:w-[40%] lg:w-[calc(25%-18px)]"><div className="aspect-square rounded-2xl bg-[#1a1a18]" /><div className="mt-4 h-4 w-3/4 rounded bg-[#1a1a18]" /><div className="mt-3 h-4 w-1/3 rounded bg-[#1a1a18]" /></div>)}
                    </div>
                ) : products.length === 0 ? (
                    <p className="mx-5 border border-white/10 bg-[#111111] px-6 py-10 text-sm text-[#99958c] sm:mx-8 lg:mx-16">Customizable products will appear here soon.</p>
                ) : (
                    <div ref={sliderRef} onScroll={updateScrollControls} className="flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-5 pb-5 scrollbar-hide sm:gap-6 sm:px-8 lg:px-16" style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}>
                        {products.map(product => {
                            const href = `/products/${productSlug(product.product_name)}`;
                            return (
                                <Link key={product.id} data-custom-product href={href} className="group w-[76%] flex-none snap-start sm:w-[40%] lg:w-[calc(25%-18px)]">
                                    <div className="relative aspect-square overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#1d1c19] to-[#121210] p-3.5 transition-all duration-300 group-hover:-translate-y-1 group-hover:border-[#c6a15b]/50 group-hover:shadow-[0_18px_40px_rgba(0,0,0,0.45)]">
                                        <div className="relative h-full w-full overflow-hidden rounded-xl"><Image src={resolveMediaUrl(product.product_image, "/images/product-placeholder.png") || "/images/product-placeholder.png"} alt={product.product_name} fill unoptimized sizes="(max-width: 640px) 76vw, (max-width: 1024px) 40vw, 25vw" className="object-contain p-3 transition-transform duration-700 group-hover:scale-[1.06]" /></div>
<span className="absolute left-6 top-6 rounded-full border border-[#c6a15b]/40 bg-black/75 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-[#e6c77e] backdrop-blur-sm">Personalized</span>
                                    </div>
                                    <div className="flex items-center justify-between gap-3 pt-4">
                                        <div>
                                            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#c6a15b]">{product.product_type}</p>
                                            <p className="line-clamp-1 text-sm font-medium text-[#efede8] transition-colors group-hover:text-[#e6c77e]">{product.product_name}</p>
                                            <p className="mt-2 text-sm font-semibold text-white">{new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(Number(product.price) || 0)}</p>
                                        </div>
                                        <span aria-hidden="true" className="text-lg text-[#c6a15b] transition-transform group-hover:translate-x-1">→</span>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </div>
        </section>
    );
}
