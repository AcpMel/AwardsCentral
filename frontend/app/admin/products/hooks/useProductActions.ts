"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { showNotificationModal } from "@/components/ui/NotificationModalProvider";
import { productService } from "../services/productService";

export function useProductActions(onChanged?: () => void) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState("");

  async function remove(id: number) {
    if (!window.confirm("Move this product to Deleted Products? You can restore it later.")) return;
    setBusyId(id); setActionError("");
    try {
      await productService.remove(id);
      showNotificationModal({
        tone: "success",
        title: "Product Deleted",
        message: "The product has been moved to Deleted Products.",
      });
      onChanged?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to delete product.";
      setActionError(msg);
      showNotificationModal({
        tone: "error",
        title: "Delete Failed",
        message: msg,
      });
    } finally { setBusyId(null); }
  }

  function edit(id: number) { router.push(`/admin/products/${id}/edit`); }
  function view(id: number) { router.push(`/admin/products/${id}`); }

  return { busyId, actionError, remove, edit, view };
}
