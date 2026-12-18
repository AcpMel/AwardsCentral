"use client";
import Button from "@/components/ui/Button";

import { useEffect, useState } from "react";

interface Props {
  productId: number | null;
  productName?: string;
  productImage?: string | null;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export default function ProductDeleteModal({
  productId,
  productName,
  productImage,
  busy,
  onClose,
  onConfirm,
}: Props) {
  const [error, setError] = useState("");
  const [imageError, setImageError] = useState(false);
  const [prevKey, setPrevKey] = useState(`${productId}-${productImage}`);
  const currentKey = `${productId}-${productImage}`;

  if (prevKey !== currentKey) {
    setPrevKey(currentKey);
    setImageError(false);
    setError("");
  }

  useEffect(() => {
    if (productId === null) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [productId, busy, onClose]);

  if (productId === null) return null;

  async function handleConfirm() {
    setError("");

    try {
      await onConfirm();
    } catch {
      setError("Unable to delete this product. Please try again.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-white shadow-[0_30px_90px_rgba(0,0,0,0.4)]">
        <div className="flex items-center gap-3 border-b border-red-900/20 bg-[#111110] px-6 py-4 text-white">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-500/20 text-red-400">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 6h18" />
              <path d="M8 6V4h8v2" />
              <path d="m19 6-1 14H6L5 6" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
            </svg>
          </div>

          <div>
            <h2 className="text-base font-bold text-white">
              Delete Product
            </h2>
            <p className="text-xs text-white/65">
              This will move the product to Deleted Products (reversible).
            </p>
          </div>
        </div>

        <div className="p-6">
          <div className="mb-5 rounded-xl border border-[#E5DEC9] bg-[#FAF9F6] p-4">
          <div className="flex items-center gap-4">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-white">
              {productImage && !imageError ? (
                <img
                  key={productImage}
                  src={productImage}
                  alt={productName || "Product image"}
                  className="h-full w-full object-contain"
                  onError={() => setImageError(true)}
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center text-gray-400">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="28"
                    height="28"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <path d="m21 15-5-5L5 21" />
                  </svg>
                  <span className="mt-1 text-[10px]">
                    {productImage ? "Image unavailable" : "No image"}
                  </span>
                </div>
              )}
            </div>

            <div className="min-w-0">
              <p className="break-words font-medium text-gray-900">
                {productName || "Unnamed Product"}
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Product ID: {productId}
              </p>
            </div>
          </div>
        </div>

        {error && (
          <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
            {error}
          </p>
        )}

          <div className="flex justify-end gap-3">
            <Button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="rounded-xl border border-gray-300 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </Button>

            <Button
              type="button"
              onClick={handleConfirm}
              disabled={busy}
              className="rounded-xl bg-red-600 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "Deleting..." : "Delete Product"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}