export interface ProductCategory {
  id: number;
  name?: string;
  category_name?: string;
  children?: ProductCategory[];
}

export interface Product {
  id: number;
  product_name: string;
  product_description?: string;
  product_type: string;
  price: string | number;
  stocks: number;
  meta_description?: string;
  product_image?: string | null;
  product_glb?: string | null;
  is_import: boolean;
  is_best_seller: boolean;
  is_customizable: boolean;
  categories?: ProductCategory[];
  category_ids?: number[];
  created_at?: string;
  updated_at?: string;
}

export type ProductPayload = FormData;
