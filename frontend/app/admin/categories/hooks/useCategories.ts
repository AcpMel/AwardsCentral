
"use client";

import { useCallback, useEffect, useState } from "react";

import {
    Category,
    CategoryPayload,
    categoryService,
} from "../services/categoryService";

export function useCategories() {
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchCategories = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const data = await categoryService.getTree();

            setCategories(data);
        } catch (err: any) {
            setError(err.message || "Failed to load categories.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchCategories();
    }, [fetchCategories]);

    const addCategory = async (payload: CategoryPayload) => {
        await categoryService.create(payload);
        await fetchCategories();
    };

    const editCategory = async (
        id: number,
        payload: CategoryPayload
    ) => {
        await categoryService.update(id, payload);
        await fetchCategories();
    };

    const deleteCategory = async (id: number) => {
        await categoryService.delete(id);
        await fetchCategories();
    };

    return {
        categories,
        loading,
        error,
        fetchCategories,
        addCategory,
        editCategory,
        deleteCategory,
    };
}
