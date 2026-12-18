
"use client";
import Button from "@/components/ui/Button";

import { useEffect } from "react";
import ProductForm from "./ProductForm";

interface Props {
    productId: number | null;
    onClose: () => void;
    onSuccess: () => void;
}

export default function ProductEditModal({
    productId,
    onClose,
    onSuccess,
}: Props) {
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
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm sm:p-5"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="product-edit-title"
                className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-white shadow-[0_30px_90px_rgba(0,0,0,0.4)]"
            >
                <div className="flex shrink-0 items-center justify-between border-b border-[#D4AF37]/25 bg-[#111110] px-6 py-4 text-white">
                    <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E6C77E]">
                            Catalog Studio
                        </p>
                        <h2
                            id="product-edit-title"
                            className="mt-0.5 text-lg font-bold text-white"
                        >
                            Edit Product
                        </h2>
                        <p className="mt-0.5 text-xs text-white/65">
                            Update product information, pricing, inventory, and 3D assets.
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

                <div className="overflow-y-auto bg-[#FAF9F6] p-4 sm:p-6">
                    <ProductForm
                        mode="edit"
                        productId={productId}
                        embedded
                        onCancel={onClose}
                        onSuccess={onSuccess}
                    />
                </div>
            </section>
        </div>
    );
}
