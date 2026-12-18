
"use client";
import Button from "@/components/ui/Button";

interface Props {
    id: number;
    onView: () => void;
    onEdit?: () => void;
    onDelete?: () => void;
    busy: boolean;
}

export default function ProductActions({
    onView,
    onEdit,
    onDelete,
    busy,
}: Props) {
    return (
        <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
            <Button
                type="button"
                onClick={onView}
                className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
                View
            </Button>

            {onEdit && (
                <Button
                    type="button"
                    onClick={onEdit}
                    className="rounded-lg px-3 py-2 text-xs font-semibold text-amber-700 transition hover:bg-amber-50"
                >
                    Edit
                </Button>
            )}

            {onDelete && (
                <Button
                    type="button"
                    onClick={onDelete}
                    disabled={busy}
                    className="rounded-lg px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {busy ? "Deleting…" : "Delete"}
                </Button>
            )}
        </div>
    );
}
