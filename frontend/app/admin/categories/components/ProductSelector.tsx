
"use client";
import Button from "@/components/ui/Button";

import { useMemo, useState } from "react";
import { AdminProduct } from "../services/productAssignmentService";

interface ProductSelectorProps {
    products: AdminProduct[];
    assignedProductIds: number[];
    onAssign: (productIds: number[]) => Promise<void>;
}

export default function ProductSelector({
    products,
    assignedProductIds,
    onAssign,
}: ProductSelectorProps) {
    const [search, setSearch] = useState("");
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const availableProducts = useMemo(() => {
        const assigned = new Set(assignedProductIds);

        return products.filter((product) => {
            if (assigned.has(product.id)) return false;

            return product.product_name
                .toLowerCase()
                .includes(search.toLowerCase());
        });
    }, [products, assignedProductIds, search]);

    const toggleProduct = (id: number) => {
        setSelectedIds((current) =>
            current.includes(id)
                ? current.filter((item) => item !== id)
                : [...current, id]
        );
    };

    const handleAssign = async () => {
        if (!selectedIds.length) return;

        try {
            setSaving(true);
            setError("");

            await onAssign(selectedIds);
            setSelectedIds([]);
            setSearch("");
        } catch (err: any) {
            setError(err.message || "Failed to assign products.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="rounded-xl border border-gray-200 bg-white p-4">
            <h3 className="font-semibold text-gray-900">
                Assign Products
            </h3>

            <p className="mt-1 text-xs text-gray-500">
                Select products to add to this category.
            </p>

            <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products..."
                className="mt-4 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />

            {error && (
                <p className="mt-3 text-sm text-red-600">{error}</p>
            )}

            <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
                {availableProducts.length === 0 ? (
                    <p className="py-4 text-center text-sm text-gray-500">
                        No available products found.
                    </p>
                ) : (
                    availableProducts.map((product) => (
                        <label
                            key={product.id}
                            className="flex cursor-pointer items-center gap-3 rounded-lg border border-gray-100 p-3 hover:bg-gray-50"
                        >
                            <input
                                type="checkbox"
                                checked={selectedIds.includes(product.id)}
                                onChange={() => toggleProduct(product.id)}
                                className="h-4 w-4"
                            />

                            <span className="min-w-0 flex-1 text-sm text-gray-800">
                                {product.product_name}
                            </span>

                            {product.sku && (
                                <span className="text-xs text-gray-400">
                                    {product.sku}
                                </span>
                            )}
                        </label>
                    ))
                )}
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
                <span className="text-xs text-gray-500">
                    {selectedIds.length} selected
                </span>

                <Button
                    type="button"
                    onClick={handleAssign}
                    disabled={!selectedIds.length || saving}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {saving ? "Assigning..." : "Assign Selected"}
                </Button>
            </div>
        </div>
    );
}
