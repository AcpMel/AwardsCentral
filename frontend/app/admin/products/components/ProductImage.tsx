"use client";

import { useState } from "react";
import { getMediaUrl } from "../services/productService";

export default function ProductImage({ src, name }: { src?: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  const url = getMediaUrl(src);
  return <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
    {url && !failed ? <img src={url} alt={name} onError={() => setFailed(true)} className="h-full w-full object-cover" /> : <span className="text-xl text-slate-300">◇</span>}
  </div>;
}
