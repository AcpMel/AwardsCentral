
"use client";
import Button from "@/components/ui/Button";

import { useEffect, useState } from "react";
import Link from "next/link";
import ExportCsvButton from "@/components/admin/ExportCsvButton";
import AdminPageActions from "@/components/admin/AdminPageActions";
import AdminTablePagination from "@/components/admin/AdminTablePagination";
import { productService, type ProductAdminStats } from "./products/services/productService";

interface Product {
    id: number;
    product_name: string;
    product_type: string;
    price: number | string;
    stocks: number;
    created_at?: string;
}

export default function AdminDashboard() {
    const [products, setProducts] = useState<Product[]>([]);
    const [productsCount, setProductsCount] = useState(0);
    const [productPage, setProductPage] = useState(1);
    const [stats, setStats] = useState<ProductAdminStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [productsLoading, setProductsLoading] = useState(true);
    const [error, setError] = useState("");
    const [productSearch, setProductSearch] = useState("");
    const [debouncedProductSearch, setDebouncedProductSearch] = useState("");
    const [inventoryFilter, setInventoryFilter] = useState("all");

    useEffect(() => {
        async function loadDashboard() {
            try {
                const token = localStorage.getItem(
                    "awardscentral_admin_access"
                );

                if (!token) {
                    window.location.href = "/admin/login";
                    return;
                }

                setStats(await productService.stats());
            } catch (err) {
                console.error(err);
                setError("Unable to load dashboard information.");
            } finally {
                setLoading(false);
            }
        }

        loadDashboard();
    }, []);

    useEffect(() => {
        const timer = window.setTimeout(() => setDebouncedProductSearch(productSearch.trim()), 300);
        return () => window.clearTimeout(timer);
    }, [productSearch]);

    useEffect(() => {
        let active = true;
        const stockFilter = inventoryFilter === "all" ? "" : inventoryFilter === "in_stock" ? "in-stock" : inventoryFilter === "low_stock" ? "low-stock" : "out-of-stock";
        productService.listPage({ page: productPage, page_size: 10, search: debouncedProductSearch, stock_filter: stockFilter })
            .then((result) => {
                if (!active) return;
                setProducts(result.results);
                setProductsCount(result.count);
                setProductsLoading(false);
            })
            .catch((err: unknown) => {
                if (!active) return;
                console.error(err);
                setError("Unable to load dashboard products.");
                setProductsLoading(false);
            });
        return () => { active = false; };
    }, [productPage, debouncedProductSearch, inventoryFilter]);

    const totalProducts = stats?.total_products ?? 0;
    const totalStocks = stats?.total_stocks ?? 0;
    const lowStockProducts = stats?.low_stock_products ?? 0;
    const outOfStockProducts = stats?.out_of_stock_products ?? 0;

    const formatPrice = (price: number | string) =>
        new Intl.NumberFormat("en-PH", {
            style: "currency",
            currency: "PHP",
        }).format(Number(price));

    return (
        <main className="admin-dashboard min-h-screen bg-gray-100 p-5 lg:p-8">
            <div className="mx-auto max-w-[1500px]">

                <header className="mb-6 flex flex-col gap-4 border-b border-gray-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c6a15b]">Awards Central <span className="px-1 text-gray-500">/</span> Overview</p>
                        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-gray-950">Dashboard</h1>
                        <p className="mt-1 text-xs text-gray-500">A current view of your catalog and inventory.</p>
                    </div>
                    <AdminPageActions>
                        <Link href="/admin/products" className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50">View catalog</Link>
                        <Link href="/admin/products/add" className="rounded-lg bg-gradient-to-r from-[#C6A15B] to-[#E6C77E] px-4 py-2.5 text-xs font-semibold text-[#171717] shadow-sm transition">+ Add product</Link>
                    </AdminPageActions>
                </header>

                {/* LOADING */}
                {loading && (
                    <div className="rounded-xl bg-white p-8 text-center text-gray-500 shadow-sm">
                        Loading dashboard...
                    </div>
                )}

                {/* ERROR */}
                {!loading && error && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
                        {error}
                    </div>
                )}

                {!loading && !error && (
                    <>
                        {/* STATISTICS */}
                        <div className="dashboard-metrics grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">

                            <div className="dashboard-metric rounded-xl bg-white p-6 shadow-sm">
                                <p className="text-sm text-gray-500">
                                    Total Products
                                </p>

                                <h2 className="mt-3 text-3xl font-bold text-gray-900">
                                    {totalProducts}
                                </h2>

                                <p className="mt-2 text-xs text-gray-400">
                                    Products in catalog
                                </p>
                            </div>

                            <div className="dashboard-metric rounded-xl bg-white p-6 shadow-sm">
                                <p className="text-sm text-gray-500">
                                    Total Stocks
                                </p>

                                <h2 className="mt-3 text-3xl font-bold text-gray-900">
                                    {totalStocks.toLocaleString()}
                                </h2>

                                <p className="mt-2 text-xs text-gray-400">
                                    Available inventory units
                                </p>
                            </div>

                            <div className="dashboard-metric rounded-xl bg-white p-6 shadow-sm">
                                <p className="text-sm text-gray-500">
                                    Low Stock Products
                                </p>

                                <h2 className="mt-3 text-3xl font-bold text-amber-600">
                                    {lowStockProducts}
                                </h2>

                                <p className="mt-2 text-xs text-gray-400">
                                    Products with 1–5 units
                                </p>
                            </div>

                            <div className="dashboard-metric rounded-xl bg-white p-6 shadow-sm">
                                <p className="text-sm text-gray-500">
                                    Out of Stock
                                </p>

                                <h2 className="mt-3 text-3xl font-bold text-red-600">
                                    {outOfStockProducts}
                                </h2>

                                <p className="mt-2 text-xs text-gray-400">
                                    Products requiring replenishment
                                </p>
                            </div>
                        </div>

                        {/* RECENT PRODUCTS */}
                        <section className="mt-8 rounded-xl bg-white p-6 shadow-sm">
                            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                                <div>
                                    <h2 className="text-lg font-bold text-gray-900">
                                        Recent Products
                                    </h2>

                                    <p className="mt-1 text-sm text-gray-500">
                                        Your latest added products.
                                    </p>
                                </div>

                                <AdminPageActions className="sm:w-auto">
                                <ExportCsvButton
                                    filename={`recent-products-page-${productPage}`}
                                    label="Export Page"
                                    rows={products}
                                    columns={[
                                        { header: "ID", value: (product) => product.id },
                                        { header: "Product", value: (product) => product.product_name },
                                        { header: "Type", value: (product) => product.product_type },
                                        { header: "Price", value: (product) => product.price },
                                        { header: "Stock", value: (product) => product.stocks },
                                    ]}
                                />
                                <Link
                                    href="/admin/products"
                                    className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#8a6829] transition hover:bg-amber-50"
                                >
                                    View All Products →
                                </Link>
                                </AdminPageActions>
                            </div>

                            <div className="admin-filter-bar mb-4 flex flex-col gap-2 rounded-lg border border-gray-200 bg-white p-3 sm:flex-row">
                                <input value={productSearch} onChange={(event) => { setProductsLoading(true); setProductSearch(event.target.value); setProductPage(1); }} placeholder="Search products" aria-label="Search products" className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-xs" />
                                <select value={inventoryFilter} onChange={(event) => { setProductsLoading(true); setInventoryFilter(event.target.value); setProductPage(1); }} aria-label="Filter by stock status" className="rounded-lg border border-gray-300 px-3 py-2 text-xs">
                                    <option value="all">All stock statuses</option>
                                    <option value="in_stock">In stock</option>
                                    <option value="low_stock">Low stock</option>
                                    <option value="out_of_stock">Out of stock</option>
                                </select>
                                <Button type="button" onClick={() => { setProductsLoading(true); setProductSearch(""); setInventoryFilter("all"); setProductPage(1); }} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs">Clear</Button>
                            </div>
                            {productsLoading ? (
                                <div className="py-10 text-center text-sm text-gray-500">Loading products…</div>
                            ) : products.length === 0 ? (
                                <div className="py-10 text-center text-sm text-gray-500">
                                    No products available yet.
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="admin-data-table w-full min-w-[760px] text-left">
                                        <thead>
                                            <tr className="border-b border-gray-200 text-[10px] font-semibold uppercase tracking-[0.12em] text-gray-500">
                                                <th className="px-4 py-3">
                                                    Product
                                                </th>

                                                <th className="px-4 py-3">
                                                    Type
                                                </th>

                                                <th className="px-4 py-3">
                                                    Price
                                                </th>

                                                <th className="px-4 py-3">
                                                    Stock
                                                </th>

                                                <th className="px-4 py-3">
                                                    Availability
                                                </th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {products.map((product) => {
                                                const stockStatus = product.stocks <= 0
                                                    ? "Out of stock"
                                                    : product.stocks <= 5
                                                      ? "Low stock"
                                                      : "In stock";
                                                const stockTone = product.stocks <= 0
                                                    ? "border-red-500/20 bg-red-500/10 text-red-300"
                                                    : product.stocks <= 5
                                                      ? "border-amber-500/20 bg-amber-500/10 text-amber-200"
                                                      : "border-emerald-500/20 bg-emerald-500/10 text-emerald-300";

                                                return (
                                                <tr
                                                    key={product.id}
                                                    className="border-b border-gray-100 transition last:border-0 hover:bg-gray-50"
                                                >
                                                    <td className="px-4 py-4 text-sm font-medium text-gray-900">
                                                        {product.product_name}
                                                    </td>

                                                    <td className="px-4 py-4 text-sm text-gray-500">
                                                        {product.product_type}
                                                    </td>

                                                    <td className="px-4 py-4 text-sm text-gray-700">
                                                        {formatPrice(product.price)}
                                                    </td>

                                                    <td className="px-4 py-4 text-sm">
                                                        <span
                                                            className={
                                                                product.stocks === 0
                                                                    ? "font-semibold text-red-600"
                                                                    : product.stocks <= 5
                                                                      ? "font-semibold text-amber-600"
                                                                      : "text-gray-700"
                                                            }
                                                        >
                                                            {product.stocks}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-4">
                                                        <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-medium ${stockTone}`}>
                                                            {stockStatus}
                                                        </span>
                                                    </td>
                                                </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                            <AdminTablePagination
                                page={productPage}
                                pageSize={10}
                                totalItems={productsCount}
                                onPageChange={(nextPage) => { setProductsLoading(true); setProductPage(nextPage); }}
                            />
                        </section>
                    </>
                )}
            </div>
        </main>
    );
}
