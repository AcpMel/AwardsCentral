
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
    AdminProduct,
    productAssignmentService,
} from "../services/productAssignmentService";

export function useProductAssignments() {
    const [products, setProducts] = useState<AdminProduct[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const fetchProducts = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const data = await productAssignmentService.getAll();
            setProducts(data);
        } catch (err: any) {
            setError(err.message || "Failed to load products.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchProducts();
    }, [fetchProducts]);

    const assignProducts = async (
        productIds: number[],
        categoryId: number
    ) => {
        const selectedProducts = products.filter((product) =>
            productIds.includes(product.id)
        );

        await productAssignmentService.assignProducts(
            selectedProducts,
            categoryId
        );

        await fetchProducts();
    };

    const removeProduct = async (
        productId: number,
        categoryId: number
    ) => {
        const product = products.find((item) => item.id === productId);

        if (!product) {
            throw new Error("Product not found.");
        }

        await productAssignmentService.removeProduct(product, categoryId);
        await fetchProducts();
    };

    const assignedProducts = useCallback(
        (categoryId: number) => {
            return products.filter((product) => {
                const ids = product.category_ids ??
                    product.categories?.map((category) => category.id) ??
                    [];

                return ids.includes(categoryId);
            });
        },
        [products]
    );

    return {
        products,
        loading,
        error,
        fetchProducts,
        assignProducts,
        removeProduct,
        assignedProducts,
    };
}
