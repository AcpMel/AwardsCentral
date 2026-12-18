
"use client";
import Button from "@/components/ui/Button";

import { useEffect, useMemo, useState } from "react";
import { Category } from "../services/categoryService";
import CategoryItem from "./CategoryItem";

interface CategoryListProps {
    categories: Category[];
    selectedCategoryId: number | null;
    onSelect: (category: Category) => void;
    onEdit: (category: Category) => void;
    onDelete: (category: Category) => void;
}

function getAllCategoryIds(categories: Category[]): number[] {
    return categories.flatMap((category) => [
        category.id,
        ...getAllCategoryIds(category.children || []),
    ]);
}

function countCategories(categories: Category[]): number {
    return categories.reduce(
        (total, category) =>
            total +
            1 +
            countCategories(category.children || []),
        0
    );
}

function filterCategories(
    categories: Category[],
    search: string
): Category[] {
    if (!search.trim()) return categories;

    return categories.reduce<Category[]>((result, category) => {
        const matchingChildren = filterCategories(
            category.children || [],
            search
        );

        const matches =
            category.category_name
                .toLowerCase()
                .includes(search.toLowerCase());

        if (matches || matchingChildren.length > 0) {
            result.push({
                ...category,
                children: matchingChildren,
            });
        }

        return result;
    }, []);
}

export default function CategoryList({
    categories,
    selectedCategoryId,
    onSelect,
    onEdit,
    onDelete,
}: CategoryListProps) {
    const [search, setSearch] = useState("");
    const [expandedIds, setExpandedIds] = useState<number[]>([]);

    const totalCategories = countCategories(categories);

    const filteredCategories = useMemo(
        () => filterCategories(categories, search),
        [categories, search]
    );

    useEffect(() => {
        setExpandedIds(getAllCategoryIds(categories));
    }, [categories]);

    const toggleCategory = (id: number) => {
        setExpandedIds((current) =>
            current.includes(id)
                ? current.filter((item) => item !== id)
                : [...current, id]
        );
    };

    const expandAll = () => {
        setExpandedIds(getAllCategoryIds(categories));
    };

    const collapseAll = () => {
        setExpandedIds([]);
    };

    const handleSearch = (value: string) => {
        setSearch(value);

        if (value.trim()) {
            setExpandedIds(getAllCategoryIds(categories));
        }
    };

    return (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
            {/* HEADER */}
            <div className="border-b border-gray-100 bg-gray-50/70 p-4">
                <div className="flex items-center justify-between gap-3">
                    <div>
                        <h3 className="text-sm font-semibold text-gray-900">
                            All Categories
                        </h3>

                        <p className="mt-1 text-xs text-gray-500">
                            {totalCategories} categories in your hierarchy
                        </p>
                    </div>

                    <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700">
                        {categories.length} main
                    </span>
                </div>

                {/* SEARCH */}
                <div className="relative mt-4">
                    <svg
                        className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                    >
                        <circle cx="11" cy="11" r="7" />
                        <path
                            d="m16 16 4 4"
                            strokeLinecap="round"
                        />
                    </svg>

                    <input
                        type="text"
                        value={search}
                        onChange={(e) => handleSearch(e.target.value)}
                        placeholder="Search categories..."
                        className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-9 pr-9 text-sm text-gray-700 outline-none transition-all placeholder:text-gray-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    />

                    {search && (
                        <Button
                            type="button"
                            onClick={() => setSearch("")}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                            aria-label="Clear search"
                        >
                            ×
                        </Button>
                    )}
                </div>

                {/* TREE CONTROLS */}
                <div className="mt-3 flex items-center justify-between">
                    <span className="text-xs font-medium text-gray-400">
                        CATEGORY TREE
                    </span>

                    <div className="flex gap-3">
                        <Button
                            type="button"
                            onClick={expandAll}
                            className="text-xs font-medium text-blue-600 hover:text-blue-800"
                        >
                            Expand all
                        </Button>

                        <Button
                            type="button"
                            onClick={collapseAll}
                            className="text-xs font-medium text-gray-500 hover:text-gray-800"
                        >
                            Collapse all
                        </Button>
                    </div>
                </div>
            </div>

            {/* CATEGORY TREE */}
            <div className="max-h-[650px] overflow-y-auto p-3">
                {filteredCategories.length === 0 ? (
                    <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
                        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100">
                            <svg
                                className="h-6 w-6 text-gray-400"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.6"
                            >
                                <circle cx="11" cy="11" r="7" />
                                <path d="m16 16 4 4" />
                            </svg>
                        </div>

                        <p className="text-sm font-medium text-gray-700">
                            No categories found
                        </p>

                        <p className="mt-1 text-xs text-gray-400">
                            Try another category name.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-1">
                        {filteredCategories.map((category) => (
                            <CategoryItem
                                key={category.id}
                                category={category}
                                selectedCategoryId={selectedCategoryId}
                                onSelect={onSelect}
                                onEdit={onEdit}
                                onDelete={onDelete}
                                expandedIds={expandedIds}
                                onToggle={toggleCategory}
                            />
                        ))}
                    </div>
                )}
            </div>

            {/* FOOTER */}
            <div className="border-t border-gray-100 bg-gray-50/70 px-4 py-3">
                <div className="flex items-center justify-between text-xs text-gray-400">
                    <span>
                        Showing {countCategories(filteredCategories)} of{" "}
                        {totalCategories} categories
                    </span>

                    <span>
                        Click a category to manage products
                    </span>
                </div>
            </div>
        </div>
    );
}
