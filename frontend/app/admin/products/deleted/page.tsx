"use client";
import Button from "@/components/ui/Button";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Product } from "../types/product";
import { productService } from "../services/productService";
import { showNotificationModal } from "@/components/ui/NotificationModalProvider";
import ProductImage from "../components/ProductImage";
import ExportCsvButton from "@/components/admin/ExportCsvButton";
import AdminPageActions from "@/components/admin/AdminPageActions";
import AdminTablePagination from "@/components/admin/AdminTablePagination";

export default function DeletedProductsPage() {
  const [items, setItems] = useState<Product[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const result = await productService.deletedPage({ page, page_size: 10, search: debouncedSearch });
      setItems(result.results);
      setCount(result.count);
    }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to load deleted products."); }
    finally { setLoading(false); }
  }, [page, debouncedSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function restore(id: number) {
    if (!window.confirm("Restore this product to the active catalog?")) return;
    setBusy(id); setError("");
    try {
      await productService.restore(id);
      setItems(old => old.filter(p => p.id !== id));
      setCount((old) => Math.max(0, old - 1));
      showNotificationModal({
        tone: "success",
        title: "Product Restored",
        message: "The product has been restored to the active catalog.",
      });
    }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to restore product."); }
    finally { setBusy(null); }
  }

  return <main className="min-h-screen bg-slate-50/70 p-4 sm:p-8"><div className="mx-auto max-w-6xl">
    <header className="mb-7 flex flex-col gap-5 border-b border-slate-200/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700">Catalog management</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Deleted products</h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">Restore products that were previously removed from the active catalog.</p>
      </div>
      <AdminPageActions>
        <ExportCsvButton filename={`deleted-products-page-${page}`} label="Export Page" rows={items} columns={[{ header: "ID", value: (product) => product.id }, { header: "Product", value: (product) => product.product_name }, { header: "Type", value: (product) => product.product_type }, { header: "Price", value: (product) => product.price }, { header: "Stock", value: (product) => product.stocks }]} />
        <Link href="/admin/products" className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-amber-300 hover:bg-amber-50">Back to products</Link>
      </AdminPageActions>
    </header>    {error && <p className="mt-5 whitespace-pre-line rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="admin-filter-bar flex flex-col gap-2 border-b border-slate-100 p-3 sm:flex-row">
        <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search deleted products" aria-label="Search deleted products" className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs" />
        <Button type="button" onClick={() => { setSearch(""); setPage(1); }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">Clear</Button>
      </div>
      {loading ? <p className="p-12 text-center text-sm text-slate-500">Loading deleted products…</p> : items.length === 0 ? <div className="p-14 text-center"><h2 className="font-semibold text-slate-800">{count === 0 ? "Trash is empty" : "No deleted products match your search"}</h2><p className="mt-1 text-sm text-slate-500">Deleted products will appear here.</p></div> :
      <div className="divide-y divide-slate-100">{items.map(p => <div key={p.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"><div className="flex items-center gap-3"><ProductImage src={p.product_image} name={p.product_name} /><div><p className="text-sm font-semibold text-slate-800">{p.product_name}</p><p className="mt-1 text-xs text-slate-400">ID: {p.id} · {p.product_type}</p></div></div><Button disabled={busy === p.id} onClick={() => restore(p.id)} className="rounded-xl border border-emerald-200 px-4 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50">{busy === p.id ? "Restoring…" : "Restore product"}</Button></div>)}</div>}
      <AdminTablePagination page={page} pageSize={10} totalItems={count} onPageChange={setPage} />
    </section>
  </div></main>;
}
