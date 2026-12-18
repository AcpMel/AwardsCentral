
"use client";
import Button from "@/components/ui/Button";

import { useEffect, useState } from "react";
import type { Product } from "../types/product";
import { productService, getMediaUrl } from "../services/productService";

interface Props {
    productId: number | null;
    onClose: () => void;
}

export default function ProductViewModal({ productId, onClose }: Props) {
    const [product, setProduct] = useState<Product | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [prevProductId, setPrevProductId] = useState<number | null>(
        productId
    );

    if (prevProductId !== productId) {
        setPrevProductId(productId);
        if (productId) {
            setLoading(true);
            setError("");
            setProduct(null);
        }
    }

    useEffect(() => {
        if (!productId) return;

        let active = true;

        productService
            .get(productId)
            .then((result) => {
                if (active) setProduct(result);
            })
            .catch((err) => {
                if (active) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Unable to load product details."
                    );
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [productId]);

    useEffect(() => {
        if (!productId) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [productId, onClose]);

    if (!productId) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="product-view-title"
                className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-white shadow-[0_30px_90px_rgba(0,0,0,0.4)]"
            >
                <div className="flex shrink-0 items-center justify-between border-b border-[#D4AF37]/25 bg-[#111110] px-6 py-4 text-white">
                    <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E6C77E]">
                            Product Overview
                        </p>
                        <h2
                            id="product-view-title"
                            className="mt-0.5 text-lg font-bold text-white"
                        >
                            Product Details
                        </h2>

                        <p className="mt-0.5 text-xs text-white/65">
                            Catalog ID: #{productId}
                        </p>
                    </div>

                    <Button
                        type="button"
                        onClick={onClose}
                        aria-label="Close modal"
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-sm text-white/75 transition hover:border-[#D4AF37] hover:text-[#E6C77E]"
                    >
                        ✕
                    </Button>
                </div>

                <div className="flex-1 overflow-y-auto bg-[#FAF9F6] p-6">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-12 text-sm text-slate-500">
                            <div className="mb-3 h-8 w-8 animate-spin rounded-full border-4 border-[#D4AF37] border-t-transparent" />
                            Loading product details…
                        </div>
                    ) : error ? (
                        <p className="whitespace-pre-line rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
                            {error}
                        </p>
                    ) : product ? (
                        <div className="space-y-5">
                            <div className="flex flex-col gap-5 rounded-2xl border border-[#E5DEC9] bg-white p-5 shadow-sm sm:flex-row sm:items-center">
                                {/* Product Image */}
                                <div className="h-32 w-32 shrink-0 overflow-hidden rounded-xl border border-[#ECE8DF] bg-[#FAF9F6] p-2">
                                    {product.product_image ? (
                                        /* eslint-disable-next-line @next/next/no-img-element */
                                        <img
                                            src={getMediaUrl(product.product_image) || ""}
                                            alt={product.product_name}
                                            className="block h-full w-full object-contain"
                                        />
                                    ) : (
                                        <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">
                                            No image
                                        </div>
                                    )}
                                </div>

                                <div className="min-w-0 flex-1">
                                    <span className="inline-flex rounded-full border border-[#D4AF37]/40 bg-[#FAF6EC] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#987537]">
                                        {product.product_type || "General"}
                                    </span>

                                    <h3 className="mt-2 text-xl font-bold text-[#171717]">
                                        {product.product_name}
                                    </h3>

                                    <p className="mt-2 text-2xl font-bold text-[#987537]">
                                        ₱
                                        {Number(product.price || 0).toLocaleString(
                                            "en-PH",
                                            {
                                                minimumFractionDigits: 2,
                                            }
                                        )}
                                    </p>
                                </div>
                            </div>

                            {/* Product Information */}
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                <Info
                                    label="Available stock"
                                    value={`${product.stocks ?? 0} units`}
                                />

                                <Info
                                    label="Product type"
                                    value={product.product_type || "—"}
                                />

                                <Info
                                    label="Imported"
                                    value={product.is_import ? "Yes" : "No"}
                                />

                                <Info
                                    label="Best seller"
                                    value={product.is_best_seller ? "Yes" : "No"}
                                />

                                <Info
                                    label="Customizable"
                                    value={product.is_customizable ? "Yes" : "No"}
                                />
                            </div>

                            {/* Description */}
                            <div className="rounded-xl border border-[#E5DEC9] bg-white p-4">
                                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#987537]">
                                    Description
                                </p>

                                <p className="whitespace-pre-line text-sm leading-6 text-slate-600">
                                    {product.product_description ||
                                        "No description provided."}
                                </p>
                            </div>

                            {/* Categories */}
                            <div className="rounded-xl border border-[#E5DEC9] bg-white p-4">
                                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#987537]">
                                    Categories
                                </p>

                                <div className="flex flex-wrap gap-2">
                                    {product.categories?.length ? (
                                        product.categories.map((category) => (
                                            <span
                                                key={category.id}
                                                className="rounded-full border border-[#E5DEC9] bg-[#FAF6EC] px-3 py-1 text-xs font-semibold text-[#8B6A29]"
                                            >
                                                {category.name ||
                                                    category.category_name ||
                                                    `Category ${category.id}`}
                                            </span>
                                        ))
                                    ) : (
                                        <span className="text-sm text-slate-500">
                                            No categories assigned.
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Meta Description */}
                            <div className="rounded-xl border border-[#E5DEC9] bg-white p-4">
                                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#987537]">
                                    Meta Description
                                </p>

                                <p className="text-sm text-slate-600">
                                    {product.meta_description || "—"}
                                </p>
                            </div>

                            {/* Close Button */}
                            <div className="pt-1">
                                <Button
                                    type="button"
                                    onClick={onClose}
                                    className="w-full rounded-xl bg-[#171717] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#E6C77E] transition hover:bg-[#D4AF37] hover:text-black"
                                >
                                    Close Preview
                                </Button>
                            </div>
                        </div>
                    ) : null}
                </div>
            </section>
        </div>
    );
}

function Info({
    label,
    value,
}: {
    label: string;
    value: string;
}) {
    return (
        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
            <p className="text-xs text-slate-400">{label}</p>
            <p className="mt-1 text-sm font-semibold text-slate-800">
                {value}
            </p>
        </div>
    );
}
