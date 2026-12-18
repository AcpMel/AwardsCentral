"use client";

import Button from "@/components/ui/Button";

export interface CsvColumn<Row> {
    header: string;
    value: (row: Row) => unknown;
}

function cell(value: unknown): string {
    const raw = value == null
        ? ""
        : typeof value === "string"
          ? value
          : typeof value === "object"
            ? JSON.stringify(value)
            : String(value);
    const safe = /^[\s]*[=+@\-]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replaceAll('"', '""')}"`;
}

export function exportCsv<Row>(
    filename: string,
    rows: Row[],
    columns: CsvColumn<Row>[],
) {
    const lines = [
        columns.map(({ header }) => cell(header)).join(","),
        ...rows.map((row) =>
            columns.map(({ value }) => cell(value(row))).join(","),
        ),
    ];
    const blob = new Blob(["\uFEFF", lines.join("\r\n")], {
        type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface Props<Row> {
    filename: string;
    rows: Row[];
    columns: CsvColumn<Row>[];
    label?: string;
    disabled?: boolean;
}

export default function ExportCsvButton<Row>({
    filename,
    rows,
    columns,
    label = "Export CSV",
    disabled = false,
}: Props<Row>) {
    return (
        <Button
            variant="secondary"
            size="md"
            onClick={() => exportCsv(filename, rows, columns)}
            disabled={disabled || rows.length === 0}
            className="rounded-lg border border-[#e5dcc7] bg-white px-4 py-2.5 text-sm font-semibold text-[#765b24] shadow-sm transition hover:border-[#c6a15b] hover:bg-[#faf6ec] disabled:cursor-not-allowed disabled:opacity-50"
            title="Download the currently displayed, filtered records as a CSV file"
        >
            {label} ({rows.length})
        </Button>
    );
}
