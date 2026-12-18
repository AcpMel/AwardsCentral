
"use client";
import Button from "@/components/ui/Button";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useProducts } from "./hooks/useProducts";
import { useProductFilters } from "./hooks/useProductFilters";
import { useProductActions } from "./hooks/useProductActions";

import { useRBACPermissions } from "../hooks/useRBACPermissions";
import { AdminPageSkeleton, TableSkeleton } from "@/components/ui/Skeleton";
import ExportCsvButton from "@/components/admin/ExportCsvButton";
import AdminPageActions from "@/components/admin/AdminPageActions";

import ProductStats from "./components/ProductStats";
import ProductFilters from "./components/ProductFilters";
import ProductTable from "./components/ProductTable";
import ProductPagination from "./components/ProductPagination";

import ProductAddModal from "./components/ProductAddModal";
import ProductViewModal from "./components/ProductViewModal";
import ProductEditModal from "./components/ProductEditModal";
import ProductDeleteModal from "./components/ProductDeleteModal";

const PAGE_SIZE = 10;

export default function AdminProductsPage() {
    const { products, count, stats, loading, error, refresh, setLoading } = useProducts();

    const filters = useProductFilters(products);
    const actions = useProductActions(refresh);

    const {
        hasPermission,
        loading: permissionsLoading,
    } = useRBACPermissions();

    const canView = hasPermission("products.view");
    const canAdd = hasPermission("products.add");
    const canEdit = hasPermission("products.edit");
    const canDelete = hasPermission("products.delete");
    const canRestore = hasPermission("products.restore");

    const [page, setPage] = useState(1);
    const [debouncedSearch, setDebouncedSearch] = useState("");

    const [addingOpen, setAddingOpen] = useState(false);
    const [viewingId, setViewingId] = useState<number | null>(null);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [deletingId, setDeletingId] = useState<number | null>(null);

    const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
    const visible = filters.filtered;

    useEffect(() => {
        const timer = window.setTimeout(() => setDebouncedSearch(filters.search.trim()), 300);
        return () => window.clearTimeout(timer);
    }, [filters.search]);

    useEffect(() => {
        const stockFilter = filters.stockFilter === "all"
            ? ""
            : filters.stockFilter === "in"
              ? "in-stock"
              : filters.stockFilter === "low"
                ? "low-stock"
                : "out-of-stock";
        void refresh({
            page,
            page_size: PAGE_SIZE,
            search: debouncedSearch,
            product_type: filters.typeFilter === "all" ? "" : filters.typeFilter,
            stock_filter: stockFilter,
        });
    }, [refresh, page, debouncedSearch, filters.typeFilter, filters.stockFilter]);

    const updateSearch = (value: string) => {
        setLoading(true);
        filters.setSearch(value);
        setPage(1);
    };

    // Open product view only when the user has view permission.
    const handleViewClick = (id: number) => {
        if (!canView) return;
        setViewingId(id);
    };

    // Open edit modal only when the user has edit permission.
    const handleEditClick = (id: number) => {
        if (!canEdit) return;
        setEditingId(id);
    };

    // Find the selected product before opening the delete modal.
    const handleDeleteClick = (id: number) => {
        if (!canDelete) return;

        const selectedProduct = products.find(
            (product) => product.id === id
        );

        if (!selectedProduct) {
            console.error("Unable to find product with ID:", id);
            return;
        }

        setDeletingId(id);
    };

    // Get the complete selected product for the delete modal.
    const deletingProduct = products.find(
        (product) => product.id === deletingId
    );

    async function confirmDelete() {
        if (deletingId === null || !canDelete) return;

        await actions.remove(deletingId);
        setDeletingId(null);
    }

    // Do not render the product page before permissions are checked.
    if (permissionsLoading) {
        return <AdminPageSkeleton statsCount={4} rows={6} />;
    }

    // Users without product view permission cannot access this page.
    if (!canView) {
        return (
            <main className="flex min-h-[60vh] items-center justify-center bg-slate-50 p-6">
                <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-2xl text-red-500">
                        !
                    </div>

                    <h1 className="mt-4 text-xl font-bold text-slate-900">
                        Access Denied
                    </h1>

                    <p className="mt-2 text-sm leading-6 text-slate-500">
                        You do not have permission to view the Products page.
                        Please contact your administrator if you need access.
                    </p>

                    <Link
                        href="/admin"
                        className="mt-5 inline-flex rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
                    >
                        Back to Dashboard
                    </Link>
                </div>
            </main>
        );
    }

    return (
        <main className="min-h-screen space-y-6 bg-slate-50/70 p-4 text-slate-900 sm:p-6 lg:p-8">
            <header className="flex flex-col gap-5 border-b border-slate-200/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700">Catalog management</p>
                    <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Products</h1>
                    <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">Manage product details, inventory, categories, and customization assets.</p>
                </div>
                <AdminPageActions>
                    <ExportCsvButton filename={`products-page-${page}`} label="Export Page" rows={filters.filtered} columns={[
                        { header: "ID", value: (product) => product.id },
                        { header: "Product", value: (product) => product.product_name },
                        { header: "Type", value: (product) => product.product_type || "" },
                        { header: "Price", value: (product) => product.price },
                        { header: "Stock", value: (product) => product.stocks },
                        { header: "Customizable", value: (product) => product.is_customizable ? "Yes" : "No" },
                        { header: "Best seller", value: (product) => product.is_best_seller ? "Yes" : "No" },
                    ]} />
                    {canRestore && <Link href="/admin/products/deleted" className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-amber-300 hover:bg-amber-50">Deleted products</Link>}
                    {canAdd && <Button type="button" onClick={() => setAddingOpen(true)} className="rounded-lg bg-gradient-to-r from-[#C6A15B] to-[#E6C77E] px-5 py-2.5 text-sm font-bold text-[#171717] shadow-sm transition hover:from-[#D4AF37] hover:to-[#F0D58F]">+ Add Product</Button>}
                </AdminPageActions>
            </header>

            <ProductStats data={stats} />

            {/* Product catalog */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col justify-between gap-1 px-5 pt-5 sm:flex-row sm:items-center">
                    <div>
                        <h2 className="font-bold text-slate-900">
                            Product catalog
                        </h2>

                        <p className="mt-1 text-xs text-slate-500">
                            {count} matching product{count === 1 ? "" : "s"}
                        </p>
                    </div>

                    <Button
                        type="button"
                        onClick={() => void refresh()}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-amber-300 hover:bg-amber-50"
                    >
                        ↻ Refresh
                    </Button>
                </div>

                <ProductFilters
                    search={filters.search}
                    setSearch={updateSearch}
                    stockFilter={filters.stockFilter}
                    setStockFilter={(value) => {
                        setLoading(true);
                        filters.setStockFilter(value);
                        setPage(1);
                    }}
                    typeFilter={filters.typeFilter}
                    setTypeFilter={(value) => {
                        setLoading(true);
                        filters.setTypeFilter(value);
                        setPage(1);
                    }}
                    types={filters.types}
                />

                {actions.actionError && (
                    <p className="whitespace-pre-line px-5 py-3 text-sm text-red-600">
                        {actions.actionError}
                    </p>
                )}

                {error ? (
                    <div className="p-12 text-center">
                        <p className="font-semibold text-red-600">
                            Unable to load products
                        </p>

                        <p className="mt-2 whitespace-pre-line text-sm text-slate-500">
                            {error}
                        </p>

                        <Button
                            type="button"
                            onClick={() => void refresh()}
                            className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                        >
                            Try again
                        </Button>
                    </div>
                ) : loading ? (
                    <TableSkeleton rows={6} columns={6} />
                ) : visible.length ? (
                    <>
                        <ProductTable
                            products={visible}
                            busyId={actions.busyId}
                            onView={handleViewClick}
                            onEdit={canEdit ? handleEditClick : undefined}
                            onDelete={canDelete ? handleDeleteClick : undefined}
                        />

                        <ProductPagination
                            page={page}
                            pages={pages}
                            onPage={(nextPage) => { setLoading(true); setPage(nextPage); }}
                        />
                    </>
                ) : (
                    <div className="p-14 text-center">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl text-slate-400">
                            ◇
                        </div>

                        <h3 className="mt-4 font-semibold text-slate-800">
                            {filters.search ||
                            filters.stockFilter !== "all" ||
                            filters.typeFilter !== "all"
                                ? "No matching products"
                                : "No products yet"}
                        </h3>

                        <p className="mt-1 text-sm text-slate-500">
                            Try changing your filters or add a product to get started.
                        </p>

                        {/* Show Add Product only when permitted */}
                        {canAdd && (
                            <Button
                                type="button"
                                onClick={() => setAddingOpen(true)}
                                className="mt-4 inline-flex rounded-xl bg-gradient-to-r from-[#C6A15B] to-[#E6C77E] px-5 py-2.5 text-sm font-bold text-[#171717]"
                            >
                                Add Your First Product
                            </Button>
                        )}
                    </div>
                )}
            </section>

            {/* Add modal */}
            {canAdd && (
                <ProductAddModal
                    isOpen={addingOpen}
                    onClose={() => setAddingOpen(false)}
                    onSuccess={() => {
                        setAddingOpen(false);
                        refresh();
                    }}
                />
            )}

            {/* View modal */}
            <ProductViewModal
                productId={viewingId}
                onClose={() => setViewingId(null)}
            />

            {/* Edit modal */}
            {canEdit && (
                <ProductEditModal
                    productId={editingId}
                    onClose={() => setEditingId(null)}
                    onSuccess={() => {
                        setEditingId(null);
                        refresh();
                    }}
                />
            )}

            {/* Delete confirmation modal */}
            {canDelete && (
                <ProductDeleteModal
                    productId={deletingId}
                    productName={deletingProduct?.product_name}
                    productImage={deletingProduct?.product_image}
                    busy={actions.busyId === deletingId}
                    onClose={() => setDeletingId(null)}
                    onConfirm={confirmDelete}
                />
            )}
        </main>
    );
}
