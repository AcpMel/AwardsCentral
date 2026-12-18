
"use client";
import Button from "@/components/ui/Button";

import { useState } from "react";
import { Category } from "../services/categoryService";
import { AdminProduct } from "../services/productAssignmentService";
import ProductSelector from "./ProductSelector";

interface ProductAssignmentProps {
    category: Category | null;
    products: AdminProduct[];
    loading: boolean;
    onAssign: (productIds: number[], categoryId: number) => Promise<void>;
    onRemove: (productId: number, categoryId: number) => Promise<void>;
}

export default function ProductAssignment({
    category,
    products,
    loading,
    onAssign,
    onRemove,
}: ProductAssignmentProps) {
    const [removingId, setRemovingId] = useState<number | null>(null);
    const [error, setError] = useState("");

    if (!category) {
        return (
            <div className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center">
                <p className="text-sm text-gray-500">
                    Select a category to manage its products.
                </p>
            </div>
        );
    }

    const assignedProducts = products.filter((product) => {
        const ids =
            product.category_ids ??
            product.categories?.map((item) => item.id) ??
            [];

        return ids.includes(category.id);
    });

    const handleRemove = async (productId: number) => {
        try {
            setRemovingId(productId);
            setError("");

            await onRemove(productId, category.id);
        } catch (err: any) {
            setError(err.message || "Unable to remove product.");
        } finally {
            setRemovingId(null);
        }
    };

    return (
        <div className="space-y-5">
            <div>
                <h2 className="text-lg font-semibold text-gray-900">
                    Products in {category.category_name}
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                    {assignedProducts.length} assigned product(s)
                </p>
            </div>

            <ProductSelector
                products={products}
                assignedProductIds={assignedProducts.map(
                    (product) => product.id
                )}
                onAssign={(productIds) =>
                    onAssign(productIds, category.id)
                }
            />

            <div className="rounded-xl border border-gray-200 bg-white p-4">
                <h3 className="font-semibold text-gray-900">
                    Assigned Products
                </h3>

                {error && (
                    <p className="mt-3 text-sm text-red-600">{error}</p>
                )}

                {loading ? (
                    <p className="py-6 text-center text-sm text-gray-500">
                        Loading products...
                    </p>
                ) : assignedProducts.length === 0 ? (
                    <p className="py-6 text-center text-sm text-gray-500">
                        No products assigned to this category.
                    </p>
                ) : (
                    <div className="mt-3 divide-y divide-gray-100">
                        {assignedProducts.map((product) => (
                            <div
                                key={product.id}
                                className="flex items-center justify-between gap-3 py-3"
                            >
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-medium text-gray-800">
                                        {product.product_name}
                                    </p>

                                    {product.sku && (
                                        <p className="text-xs text-gray-400">
                                            SKU: {product.sku}
                                        </p>
                                    )}
                                </div>

                                <Button
                                    type="button"
                                    onClick={() =>
                                        handleRemove(product.id)
                                    }
                                    disabled={removingId === product.id}
                                    className="shrink-0 rounded-md px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                                >
                                    {removingId === product.id
                                        ? "Removing..."
                                        : "Remove"}
                                </Button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
