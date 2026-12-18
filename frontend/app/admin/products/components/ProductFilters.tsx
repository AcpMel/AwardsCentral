import type { ChangeEvent } from "react";

type Props = {
  search: string; setSearch: (v: string) => void;
  stockFilter: string; setStockFilter: (v: string) => void;
  typeFilter: string; setTypeFilter: (v: string) => void;
  types: string[];
};

export default function ProductFilters(p: Props) {
  return <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
    <div className="relative min-w-0 flex-1">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">⌕</span>
      <input value={p.search} onChange={(e: ChangeEvent<HTMLInputElement>) => p.setSearch(e.target.value)} placeholder="Search by product name, type, or ID..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-100" />
    </div>
    <select value={p.typeFilter} onChange={e => p.setTypeFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-amber-500">
      <option value="all">All product types</option>{p.types.map(t => <option key={t} value={t}>{t}</option>)}
    </select>
    <select value={p.stockFilter} onChange={e => p.setStockFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-amber-500">
      <option value="all">All stock levels</option><option value="in">In stock (&gt; 5)</option><option value="low">Low stock (1–5)</option><option value="out">Out of stock</option>
    </select>
  </div>;
}
