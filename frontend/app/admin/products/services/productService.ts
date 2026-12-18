import type { Product, ProductCategory } from "../types/product";

export interface ProductPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: Product[];
}

export interface ProductListParams {
  page?: number;
  page_size?: number;
  search?: string;
  product_type?: string;
  stock_filter?: string;
}

export interface ProductAdminStats {
  total_products: number;
  total_stocks: number;
  best_sellers: number;
  low_stock_products: number;
  out_of_stock_products: number;
}

const API_ROOT = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api").replace(/\/+$/, "");
const ACCESS_KEY = "awardscentral_admin_access";
const REFRESH_KEY = "awardscentral_admin_refresh";

function authHeaders(): HeadersInit {
  if (typeof window === "undefined") return {};
  const token = localStorage.getItem(ACCESS_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  new Headers(authHeaders()).forEach((value, key) => headers.set(key, value));
  if (!(init.body instanceof FormData) && init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(`${API_ROOT}${path}`, { ...init, headers, cache: "no-store" });
  const data = await response.json().catch(() => null);

  if (response.status === 401) {
    if (typeof window !== "undefined") {
      localStorage.removeItem(ACCESS_KEY);
      localStorage.removeItem(REFRESH_KEY);
      window.location.href = "/admin/login";
    }
    throw new Error("Your session has expired. Please log in again.");
  }
  if (response.status === 403) throw new Error("You do not have permission to perform this action.");
  if (!response.ok) {
    const message = data && typeof data === "object"
      ? Object.entries(data).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(", ") : String(value)}`).join("\n")
      : "The request could not be completed.";
    throw new Error(message || "The request could not be completed.");
  }
  return data as T;
}

function unwrapList<T>(data: T[] | { results?: T[] }): T[] {
  return Array.isArray(data) ? data : data?.results ?? [];
}

async function requestAllPages<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; page <= 1000; page += 1) {
    const separator = path.includes("?") ? "&" : "?";
    const data = await request<T[] | { results?: T[]; next?: unknown }>(
      `${path}${separator}page=${page}`,
    );
    if (Array.isArray(data)) return page === 1 ? data : items.concat(data);
    items.push(...(data.results ?? []));
    if (!data.next) return items;
  }
  throw new Error("The server returned too many pages for this list.");
}

export const productService = {
  async listPage(params: ProductListParams = {}): Promise<ProductPage> {
    const query = new URLSearchParams({
      page: String(params.page ?? 1),
      page_size: String(params.page_size ?? 10),
    });
    if (params.search) query.set("search", params.search);
    if (params.product_type) query.set("product_type", params.product_type);
    if (params.stock_filter) query.set("stock_filter", params.stock_filter);
    return request<ProductPage>(`/products/?${query.toString()}`);
  },
  stats(): Promise<ProductAdminStats> {
    return request<ProductAdminStats>("/products/admin-stats/");
  },
  async list(): Promise<Product[]> {
    return requestAllPages<Product>("/products/");
  },
  get(id: number): Promise<Product> {
    return request<Product>(`/products/${id}/`);
  },
  create(body: FormData): Promise<Product> {
    return request<Product>("/products/", { method: "POST", body });
  },
  update(id: number, body: FormData): Promise<Product> {
    return request<Product>(`/products/${id}/`, { method: "PATCH", body });
  },
  remove(id: number): Promise<void> {
    return request<void>(`/products/${id}/`, { method: "DELETE" });
  },
  async deleted(): Promise<Product[]> {
    return requestAllPages<Product>("/products/deleted/");
  },
  async deletedPage(params: Pick<ProductListParams, "page" | "page_size" | "search"> = {}): Promise<ProductPage> {
    const query = new URLSearchParams({
      page: String(params.page ?? 1),
      page_size: String(params.page_size ?? 10),
    });
    if (params.search) query.set("search", params.search);
    return request<ProductPage>(`/products/deleted/?${query.toString()}`);
  },
  restore(id: number): Promise<Product> {
    return request<Product>(`/products/${id}/restore/`, { method: "POST" });
  },
  async categories(): Promise<ProductCategory[]> {
    try {
      const tree = await request<ProductCategory[] | { results?: ProductCategory[] }>("/categories/tree/");
      return unwrapList(tree);
    } catch {
      return unwrapList(await request<ProductCategory[] | { results?: ProductCategory[] }>("/categories/"));
    }
  },
};

import { resolveMediaUrl } from "@/lib/mediaUrl";

export function getMediaUrl(path?: string | null): string | null {
  return resolveMediaUrl(path, null);
}
