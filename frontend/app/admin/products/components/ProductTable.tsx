
"use client";

import type { Product } from "../types/product";
import ProductImage from "./ProductImage";
import ProductActions from "./ProductActions";

interface Props {
    products: Product[];
    busyId: number | null;
    onView: (id: number) => void;
    onEdit?: (id: number) => void;
    onDelete?: (id: number) => void;
}

export default function ProductTable({
    products,
    busyId,
    onView,
    onEdit,
    onDelete,
}: Props) {
    return (
        <div className="overflow-x-auto">
            <table className="admin-data-table w-full min-w-[850px] text-left">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                        <th className="px-5 py-4 font-semibold">Product</th>
                        <th className="px-5 py-4 font-semibold">Type</th>
                        <th className="px-5 py-4 font-semibold">Price</th>
                        <th className="px-5 py-4 font-semibold">Stock</th>
                        <th className="px-5 py-4 font-semibold">Product tags</th>
                        <th className="px-5 py-4 text-right font-semibold">Actions</th>
                    </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                    {products.map((product) => (
                        <tr
                            key={product.id}
                            className="transition hover:bg-slate-50/70"
                        >
                            <td className="px-5 py-4">
                                <div className="flex items-center gap-3">
                                    <ProductImage
                                        src={product.product_image}
                                        name={product.product_name}
                                    />

                                    <div className="min-w-0">
                                        <p className="max-w-[260px] truncate text-sm font-semibold text-slate-800">
                                            {product.product_name}
                                        </p>

                                        <p className="mt-1 text-xs text-slate-400">
                                            Product ID: {product.id}
                                        </p>
                                    </div>
                                </div>
                            </td>

                            <td className="px-5 py-4 text-sm text-slate-600">
                                {product.product_type || "—"}
                            </td>

                            <td className="px-5 py-4 text-sm font-semibold text-slate-800">
                                ₱
                                {Number(product.price || 0).toLocaleString("en-PH", {
                                    minimumFractionDigits: 2,
                                })}
                            </td>

                            <td className="px-5 py-4">
                                <span className="text-sm font-semibold text-slate-700">
                                    {product.stocks ?? 0}
                                </span>

                                <span className="ml-2 text-xs text-slate-400">
                                    units
                                </span>
                            </td>

                            <td className="px-5 py-4">
                                <div className="flex flex-wrap gap-1.5">
                                    {product.is_best_seller && (
                                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-700">
                                            Best seller
                                        </span>
                                    )}

                                    {product.is_customizable && (
                                        <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-semibold text-violet-700">
                                            Customizable
                                        </span>
                                    )}

                                    {Number(product.stocks) <= 0 ? (
                                        <span className="rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-semibold text-red-600">
                                            Out of stock
                                        </span>
                                    ) : Number(product.stocks) <= 5 ? (
                                        <span className="rounded-full bg-orange-50 px-2.5 py-1 text-[10px] font-semibold text-orange-700">
                                            Low stock
                                        </span>
                                    ) : (
                                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
                                            In stock
                                        </span>
                                    )}
                                </div>
                            </td>

                            <td className="px-5 py-4">
                                <ProductActions
                                    id={product.id}
                                    busy={busyId === product.id}
                                    onView={() => onView(product.id)}
                                    onEdit={
                                        onEdit
                                            ? () => onEdit(product.id)
                                            : undefined
                                    }
                                    onDelete={
                                        onDelete
                                            ? () => onDelete(product.id)
                                            : undefined
                                    }
                                />
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
