"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import ExportCsvButton from "@/components/admin/ExportCsvButton";
import AdminPageActions from "@/components/admin/AdminPageActions";
import Button from "@/components/ui/Button";
import { getAuditLogs, type AuditLog, type AuditLogPage } from "./auditService";

const inputClass = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-[#D4AF37]";
const buttonClass = "rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";

function displayDate(value: string) {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function formatDetails(details: Record<string, unknown>) {
    return Object.entries(details).map(([key, value]) => {
        if (value && typeof value === "object" && !Array.isArray(value)) {
            const change = value as Record<string, unknown>;
            if ("old" in change || "new" in change) return `${key}: ${String(change.old ?? "—")} → ${String(change.new ?? "—")}`;
        }
        return `${key.replaceAll("_", " ")}: ${typeof value === "string" ? value : JSON.stringify(value)}`;
    }).join(" · ");
}

export default function ChangeHistoryPage() {
    const [page, setPage] = useState<AuditLogPage | null>(null);
    const [pageNumber, setPageNumber] = useState(1);
    const [filters, setFilters] = useState({ search: "", action: "", object_type: "", date_from: "", date_to: "" });
    const [applied, setApplied] = useState(filters);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            setPage(await getAuditLogs({ ...applied, page: pageNumber, page_size: 10 }));
        } catch (err) {
            setError(err instanceof Error ? err.message : "Unable to load change history.");
        } finally {
            setLoading(false);
        }
    }, [applied, pageNumber]);

    useEffect(() => {
        const timer = window.setTimeout(() => { void load(); }, 0);
        return () => window.clearTimeout(timer);
    }, [load]);

    function applyFilters(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setPageNumber(1);
        setApplied(filters);
    }

    return (
        <section className="space-y-6">
            <header className="border-b border-gray-200 pb-6">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#a17a2b]">Administration</p>
                <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-950">Change History</h1>
                <p className="mt-1 max-w-3xl text-sm leading-6 text-gray-500">Review administrator actions across products, categories, orders, appointments, and access settings.</p>
            </header>

            <form onSubmit={applyFilters} className="admin-filter-bar grid gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm md:grid-cols-3 xl:grid-cols-6">
                <label className="text-xs font-semibold text-gray-600">Search<input className={`${inputClass} mt-1`} value={filters.search} onChange={e => setFilters({ ...filters, search: e.target.value })} placeholder="Actor, record, action" /></label>
                <label className="text-xs font-semibold text-gray-600">Action<input className={`${inputClass} mt-1`} value={filters.action} onChange={e => setFilters({ ...filters, action: e.target.value })} placeholder="e.g. product_updated" /></label>
                <label className="text-xs font-semibold text-gray-600">Resource<input className={`${inputClass} mt-1`} value={filters.object_type} onChange={e => setFilters({ ...filters, object_type: e.target.value })} placeholder="e.g. order" /></label>
                <label className="text-xs font-semibold text-gray-600">From<input className={`${inputClass} mt-1`} type="date" value={filters.date_from} onChange={e => setFilters({ ...filters, date_from: e.target.value })} /></label>
                <label className="text-xs font-semibold text-gray-600">To<input className={`${inputClass} mt-1`} type="date" value={filters.date_to} onChange={e => setFilters({ ...filters, date_to: e.target.value })} /></label>
                <div className="flex items-end"><Button type="submit" variant="primary" size="md" className="w-full">Apply filters</Button></div>
            </form>

            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="flex flex-col gap-4 border-b border-gray-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div><h2 className="font-semibold text-gray-900">Administrator activity</h2><p className="mt-1 text-xs text-gray-500">{page?.count ?? 0} matching entries</p></div>
                    <AdminPageActions>
                        <ExportCsvButton filename={`admin-change-history-page-${pageNumber}`} rows={page?.results ?? []} columns={[
                            { header: "When", value: (entry) => displayDate(entry.created_at) },
                            { header: "Administrator", value: (entry) => entry.actor_name || entry.actor_email || "System" },
                            { header: "Action", value: (entry) => entry.action },
                            { header: "Resource", value: (entry) => entry.object_type },
                            { header: "Record ID", value: (entry) => entry.object_id },
                            { header: "Changes", value: (entry) => formatDetails(entry.details) },
                        ]} label="Export Page" />
                        <Button type="button" onClick={() => void load()} className={buttonClass} disabled={loading}>Refresh</Button>
                    </AdminPageActions>
                </div>
                {error ? <div role="alert" className="m-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}
                <div className="overflow-x-auto">
                    <table className="admin-data-table w-full min-w-[760px] text-left text-sm">
                        <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500"><tr><th className="px-5 py-3">When</th><th className="px-5 py-3">Administrator</th><th className="px-5 py-3">Action</th><th className="px-5 py-3">Record</th><th className="px-5 py-3">Changes</th></tr></thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? <tr><td colSpan={5} className="px-5 py-12 text-center text-gray-500">Loading change history…</td></tr> : null}
                            {!loading && !error && page?.results.length === 0 ? <tr><td colSpan={5} className="px-5 py-12 text-center text-gray-500">No changes match these filters.</td></tr> : null}
                            {!loading && page?.results.map((entry: AuditLog) => <tr key={entry.id} className="align-top hover:bg-gray-50/70"><td className="whitespace-nowrap px-5 py-4 text-gray-600">{displayDate(entry.created_at)}</td><td className="px-5 py-4 font-medium text-gray-800">{entry.actor_name || entry.actor_email || "System"}</td><td className="px-5 py-4"><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">{entry.action.replaceAll("_", " ")}</span></td><td className="px-5 py-4 text-gray-700">{entry.object_type.replaceAll("_", " ")} <span className="text-gray-400">#{entry.object_id || "—"}</span></td><td className="max-w-xl px-5 py-4 text-xs leading-5 text-gray-600">{formatDetails(entry.details)}</td></tr>)}
                        </tbody>
                    </table>
                </div>
                <footer className="flex items-center justify-between border-t border-gray-200 px-5 py-4 text-sm text-gray-600"><span>Page {pageNumber}{page ? ` of ${Math.max(1, Math.ceil(page.count / 10))}` : ""}</span><div className="flex gap-2"><Button type="button" className={buttonClass} disabled={loading || pageNumber <= 1} onClick={() => setPageNumber(n => n - 1)}>Previous</Button><Button type="button" className={buttonClass} disabled={loading || !page?.next} onClick={() => setPageNumber(n => n + 1)}>Next</Button></div></footer>
            </div>
        </section>
    );
}
