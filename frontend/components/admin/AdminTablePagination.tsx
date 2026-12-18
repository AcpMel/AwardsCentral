"use client";

import { useMemo, useState } from "react";
import Button from "@/components/ui/Button";

export function useAdminTablePage<T>(items: T[], pageSize = 10) {
    const [page, setPage] = useState(1);
    const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
    const currentPage = Math.min(page, pageCount);
    const pageItems = useMemo(
        () => items.slice((currentPage - 1) * pageSize, currentPage * pageSize),
        [items, currentPage, pageSize],
    );

    return { pageItems, page: currentPage, pageCount, pageSize, setPage };
}

type AdminTablePaginationProps = {
    page: number;
    pageSize: number;
    totalItems: number;
    onPageChange: (page: number) => void;
};

export default function AdminTablePagination({
    page,
    pageSize,
    totalItems,
    onPageChange,
}: AdminTablePaginationProps) {
    const pageCount = Math.max(1, Math.ceil(totalItems / pageSize));
    const currentPage = Math.min(page, pageCount);
    const firstItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
    const lastItem = Math.min(currentPage * pageSize, totalItems);
    if (totalItems <= pageSize) return null;

    return (
        <nav
            aria-label="Table pagination"
            className="flex flex-col gap-3 border-t border-gray-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
            <p className="text-xs text-gray-500" aria-live="polite">
                Showing <span className="font-semibold text-gray-700">{firstItem}–{lastItem}</span> of{" "}
                <span className="font-semibold text-gray-700">{totalItems}</span>
            </p>
            <div className="flex items-center gap-2">
                <Button
                    size="sm"
                    disabled={currentPage <= 1}
                    onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                >
                    Previous
                </Button>
                <span className="min-w-16 text-center text-xs font-medium text-gray-600" aria-current="page">
                    {currentPage} / {pageCount}
                </span>
                <Button
                    size="sm"
                    disabled={currentPage >= pageCount}
                    onClick={() => onPageChange(Math.min(pageCount, currentPage + 1))}
                >
                    Next
                </Button>
            </div>
        </nav>
    );
}
