import type { ProductAdminStats } from "../services/productService";

export default function ProductStats({ data }: { data: ProductAdminStats | null }) {
  const stats = [
    { label: "Total products", value: data?.total_products ?? 0, hint: "Active catalog" },
    { label: "Total stock units", value: data?.total_stocks ?? 0, hint: "Across all products" },
    { label: "Best sellers", value: data?.best_sellers ?? 0, hint: "Featured products" },
    { label: "Low / out of stock", value: (data?.low_stock_products ?? 0) + (data?.out_of_stock_products ?? 0), hint: "5 units or fewer" },
  ];
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
    {stats.map((s, i) => <div key={s.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between"><p className="text-sm font-medium text-slate-500">{s.label}</p><span className="rounded-xl bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">0{i + 1}</span></div>
      <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{s.value.toLocaleString()}</p>
      <p className="mt-1 text-xs text-slate-400">{s.hint}</p>
    </div>)}
  </div>;
}
