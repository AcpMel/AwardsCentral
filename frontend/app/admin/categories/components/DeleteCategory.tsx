
"use client";
import Button from "@/components/ui/Button";

import { useState } from "react";
import { Category } from "../services/categoryService";

interface DeleteCategoryProps {
    category: Category;
    onDelete: (id: number) => Promise<void>;
    onCancel: () => void;
}

export default function DeleteCategory({
    category,
    onDelete,
    onCancel,
}: DeleteCategoryProps) {
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState("");

    const handleDelete = async () => {
        try {
            setDeleting(true);
            setError("");

            await onDelete(category.id);
        } catch (err: any) {
            const protectedRecords = err?.data?.protected_records;

            if (protectedRecords?.length) {
                const details = protectedRecords
                    .map(
                        (record: any) =>
                            `${record.model} #${record.id}: ${record.record}`
                    )
                    .join("\n");

                setError(
                    `${err.message}\nProtected records:\n${details}`
                );
            } else {
                setError(err.message || "Unable to delete category.");
            }
        } finally {
            setDeleting(false);
        }
    };

    return (
        <div className="rounded-xl border border-red-200 bg-white p-5 shadow-sm">
            <h3 className="text-lg font-semibold text-gray-900">
                Delete Category
            </h3>

            <p className="mt-2 text-sm text-gray-600">
                Are you sure you want to delete{" "}
                <strong>{category.category_name}</strong> and its
                subcategories?
            </p>

            <p className="mt-2 text-xs text-red-600">
                This action cannot be undone.
            </p>

            {error && (
                <pre className="mt-4 whitespace-pre-wrap rounded-lg bg-red-50 p-3 text-xs text-red-700">
                    {error}
                </pre>
            )}

            <div className="mt-5 flex gap-2">
                <Button
                    onClick={handleDelete}
                    disabled={deleting}
                    className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                >
                    {deleting ? "Deleting..." : "Confirm Delete"}
                </Button>

                <Button
                    onClick={onCancel}
                    disabled={deleting}
                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                    Cancel
                </Button>
            </div>
        </div>
    );
}
