
"use client";

import { useMemo, useState } from "react";
import type { Product } from "../types/product";

export function useProductFilters(products: Product[]) {
    const [search, setSearch] = useState("");
    const [stockFilter, setStockFilter] = useState("all");
    const [typeFilter, setTypeFilter] = useState("all");

    const types = useMemo(() => {
        return Array.from(
            new Set(
                products
                    .map((product) => product.product_type)
                    .filter((type): type is string => Boolean(type))
            )
        ).sort((a, b) => a.localeCompare(b));
    }, [products]);

    const filtered = useMemo(() => {
        const query = search.trim().toLowerCase();

        return products.filter((product) => {
            // Search only by product name.
            const matchesSearch =
                !query ||
                (product.product_name ?? "")
                    .toLowerCase()
                    .includes(query);

            const stock = Number(product.stocks ?? 0);

            const matchesStock =
                stockFilter === "all" ||
                (stockFilter === "out" && stock <= 0) ||
                (stockFilter === "low" && stock > 0 && stock <= 5) ||
                (stockFilter === "in" && stock > 5);

            const matchesType =
                typeFilter === "all" ||
                product.product_type === typeFilter;

            return matchesSearch && matchesStock && matchesType;
        });
    }, [products, search, stockFilter, typeFilter]);

    return {
        search,
        setSearch,
        stockFilter,
        setStockFilter,
        typeFilter,
        setTypeFilter,
        types,
        filtered,
    };
}
