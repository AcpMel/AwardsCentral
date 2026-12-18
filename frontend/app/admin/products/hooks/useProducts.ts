"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Product } from "../types/product";
import { productService, type ProductAdminStats, type ProductListParams } from "../services/productService";

export function useProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [count, setCount] = useState(0);
  const [stats, setStats] = useState<ProductAdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const latestParams = useRef<ProductListParams>({ page: 1, page_size: 10 });

  useEffect(() => {
    let active = true;
    productService.stats().then((value) => {
      if (active) setStats(value);
    }).catch((err: unknown) => {
      console.error("Unable to load product statistics:", err);
    });
    return () => { active = false; };
  }, []);

  const refresh = useCallback(async (params?: ProductListParams) => {
    if (params) latestParams.current = params;
    setLoading(true);
    setError("");
    try {
      const result = await productService.listPage(latestParams.current);
      setProducts(result.results);
      setCount(result.count);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load products.");
    } finally {
      setLoading(false);
    }
  }, []);

  return { products, count, stats, loading, error, refresh, setProducts, setLoading };
}
