"use client";

export function Skeleton({
    className = "",
}: {
    className?: string;
}) {
    return (
        <div
            aria-hidden="true"
            className={`animate-pulse rounded-lg bg-gradient-to-r from-gray-200/80 via-gray-100 to-gray-200/80 ${className}`}
        />
    );
}

export function DarkSkeleton({
    className = "",
}: {
    className?: string;
}) {
    return (
        <div
            aria-hidden="true"
            className={`animate-pulse rounded-lg bg-[#22211d] ${className}`}
        />
    );
}

export function TableSkeleton({
    rows = 5,
    columns = 6,
}: {
    rows?: number;
    columns?: number;
}) {
    return (
        <div className="space-y-3 p-5" aria-label="Loading table data">
            <div className="grid gap-4 border-b border-gray-100 pb-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
                {Array.from({ length: columns }).map((_, idx) => (
                    <Skeleton key={idx} className="h-3.5 w-20" />
                ))}
            </div>
            {Array.from({ length: rows }).map((_, rowIdx) => (
                <div
                    key={rowIdx}
                    className="grid items-center gap-4 border-b border-gray-100/80 py-3 last:border-b-0"
                    style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
                >
                    {Array.from({ length: columns }).map((_, colIdx) => (
                        <Skeleton
                            key={colIdx}
                            className={`h-4 ${colIdx === 0 ? "w-4/5" : "w-3/4"}`}
                        />
                    ))}
                </div>
            ))}
        </div>
    );
}

export function CardGridSkeleton({
    count = 6,
    columnsClass = "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
    cardHeightClass = "h-56",
}: {
    count?: number;
    columnsClass?: string;
    cardHeightClass?: string;
}) {
    return (
        <div className={`grid gap-5 ${columnsClass}`} aria-label="Loading cards">
            {Array.from({ length: count }).map((_, idx) => (
                <div
                    key={idx}
                    className={`flex flex-col justify-between rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm ${cardHeightClass}`}
                >
                    <div className="space-y-3">
                        <Skeleton className="h-4 w-2/3" />
                        <Skeleton className="h-3 w-1/2" />
                    </div>
                    <div className="space-y-2">
                        <Skeleton className="h-3 w-full" />
                        <Skeleton className="h-8 w-28 rounded-xl" />
                    </div>
                </div>
            ))}
        </div>
    );
}

export function AdminPageSkeleton({
    statsCount = 4,
    rows = 5,
}: {
    statsCount?: number;
    rows?: number;
}) {
    return (
        <div className="space-y-6 p-4 sm:p-6" aria-label="Loading page">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-2">
                    <Skeleton className="h-7 w-56" />
                    <Skeleton className="h-4 w-80 max-w-full" />
                </div>
                <Skeleton className="h-10 w-32 rounded-xl" />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: statsCount }).map((_, idx) => (
                    <div
                        key={idx}
                        className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
                    >
                        <Skeleton className="h-3 w-24" />
                        <Skeleton className="mt-3 h-7 w-20" />
                    </div>
                ))}
            </div>

            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                <TableSkeleton rows={rows} columns={5} />
            </div>
        </div>
    );
}

export function StoreDetailSkeleton() {
    return (
        <main className="min-h-[75vh] bg-[#f8f7f3] px-5 py-12 sm:px-8">
            <div className="mx-auto max-w-6xl space-y-8">
                <div className="space-y-3">
                    <Skeleton className="h-3 w-32" />
                    <Skeleton className="h-9 w-72 max-w-full" />
                </div>

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                    <Skeleton className="aspect-square w-full rounded-2xl" />
                    <div className="space-y-5 rounded-2xl border border-[#ebe7de] bg-white p-7">
                        <Skeleton className="h-4 w-28" />
                        <Skeleton className="h-8 w-3/4" />
                        <Skeleton className="h-7 w-36" />
                        <div className="space-y-2 pt-4">
                            <Skeleton className="h-3.5 w-full" />
                            <Skeleton className="h-3.5 w-5/6" />
                            <Skeleton className="h-3.5 w-4/6" />
                        </div>
                        <div className="grid grid-cols-2 gap-3 pt-4">
                            <Skeleton className="h-12 w-full rounded-xl" />
                            <Skeleton className="h-12 w-full rounded-xl" />
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
}
