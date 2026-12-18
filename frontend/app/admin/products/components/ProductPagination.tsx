import Button from "@/components/ui/Button";

export default function ProductPagination({ page, pages, onPage }: { page: number; pages: number; onPage: (v: number) => void }) {
  if (pages <= 1) return null;
  return <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4">
    <p className="text-xs text-slate-500">Page <b>{page}</b> of <b>{pages}</b></p>
    <div className="flex gap-2">
      <Button size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
      <Button size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
    </div>
  </div>;
}
