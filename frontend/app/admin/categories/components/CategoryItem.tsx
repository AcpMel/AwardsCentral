
"use client";
import Button from "@/components/ui/Button";

import { Category } from "../services/categoryService";

interface CategoryItemProps {
    category: Category;
    selectedCategoryId: number | null;
    onSelect: (category: Category) => void;
    onEdit: (category: Category) => void;
    onDelete: (category: Category) => void;
    level?: number;
    expandedIds: number[];
    onToggle: (id: number) => void;
}

export default function CategoryItem({
    category,
    selectedCategoryId,
    onSelect,
    onEdit,
    onDelete,
    level = 0,
    expandedIds,
    onToggle,
}: CategoryItemProps) {
    const isSelected = selectedCategoryId === category.id;
    const hasChildren = !!category.children?.length;
    const isExpanded = expandedIds.includes(category.id);

    const childCount = category.children?.length || 0;

    return (
        <div className="relative">
            <div
                className={`group relative flex items-center gap-2 rounded-xl border transition-all duration-200 ${
                    isSelected
                        ? "border-blue-300 bg-blue-50 shadow-sm"
                        : "border-transparent hover:border-gray-200 hover:bg-gray-50"
                }`}
                style={{
                    marginLeft: `${level * 22}px`,
                }}
            >
                {/* EXPAND / COLLAPSE */}
                <Button
                    type="button"
                    onClick={() => hasChildren && onToggle(category.id)}
                    disabled={!hasChildren}
                    className={`ml-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                        hasChildren
                            ? "text-gray-500 hover:bg-gray-200 hover:text-gray-800"
                            : "cursor-default text-transparent"
                    }`}
                    aria-label={
                        isExpanded
                            ? "Collapse category"
                            : "Expand category"
                    }
                >
                    {hasChildren && (
                        <svg
                            className={`h-4 w-4 transition-transform duration-200 ${
                                isExpanded ? "rotate-90" : ""
                            }`}
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                        >
                            <path
                                d="m9 18 6-6-6-6"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        </svg>
                    )}
                </Button>

                {/* CATEGORY ICON */}
                <Button
                    type="button"
                    onClick={() => onSelect(category)}
                    className="flex min-w-0 flex-1 items-center gap-3 py-3 text-left"
                >
                    <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                            isSelected
                                ? "bg-blue-600 text-white"
                                : level === 0
                                ? "bg-indigo-50 text-indigo-600"
                                : "bg-gray-100 text-gray-500"
                        }`}
                    >
                        {hasChildren ? (
                            <svg
                                className="h-5 w-5"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.7"
                            >
                                <path
                                    d="M3 7.5A1.5 1.5 0 0 1 4.5 6H10l2 2h7.5A1.5 1.5 0 0 1 21 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"
                                    strokeLinejoin="round"
                                />
                            </svg>
                        ) : (
                            <svg
                                className="h-5 w-5"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.7"
                            >
                                <path
                                    d="M5 5.5A1.5 1.5 0 0 1 6.5 4h11A1.5 1.5 0 0 1 19 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5z"
                                    strokeLinejoin="round"
                                />
                                <path
                                    d="M8 8h8M8 12h8M8 16h5"
                                    strokeLinecap="round"
                                />
                            </svg>
                        )}
                    </div>

                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <span
                                className={`truncate text-sm ${
                                    isSelected
                                        ? "font-semibold text-blue-700"
                                        : level === 0
                                        ? "font-semibold text-gray-900"
                                        : "font-medium text-gray-700"
                                }`}
                            >
                                {category.category_name}
                            </span>

                            {level === 0 && (
                                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-600">
                                    Main
                                </span>
                            )}
                        </div>

                        {category.description && (
                            <p className="mt-0.5 truncate text-xs text-gray-400">
                                {category.description}
                            </p>
                        )}
                    </div>

                    {hasChildren && (
                        <span className="mr-2 shrink-0 rounded-full bg-gray-100 px-2 py-1 text-[11px] font-medium text-gray-500">
                            {childCount}{" "}
                            {childCount === 1 ? "child" : "children"}
                        </span>
                    )}
                </Button>

                {/* ACTIONS */}
                <div className="mr-2 flex shrink-0 items-center gap-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
                    <Button
                        type="button"
                        onClick={() => onEdit(category)}
                        title="Edit category"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-blue-100 hover:text-blue-600"
                    >
                        <svg
                            className="h-4 w-4"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                        >
                            <path
                                d="m14 5 5 5M4 20l4.5-1 10.8-10.8a2.1 2.1 0 0 0-3-3L5.5 16z"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        </svg>
                    </Button>

                    <Button
                        type="button"
                        onClick={() => onDelete(category)}
                        title="Delete category"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-red-100 hover:text-red-600"
                    >
                        <svg
                            className="h-4 w-4"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                        >
                            <path
                                d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        </svg>
                    </Button>
                </div>
            </div>

            {/* CHILD CATEGORIES */}
            {hasChildren && isExpanded && (
                <div className="relative mt-1 space-y-1">
                    <div
                        className="absolute bottom-3 top-0 w-px bg-gray-200"
                        style={{
                            left: `${level * 22 + 29}px`,
                        }}
                    />

                    {category.children!.map((child) => (
                        <CategoryItem
                            key={child.id}
                            category={child}
                            selectedCategoryId={selectedCategoryId}
                            onSelect={onSelect}
                            onEdit={onEdit}
                            onDelete={onDelete}
                            level={level + 1}
                            expandedIds={expandedIds}
                            onToggle={onToggle}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
