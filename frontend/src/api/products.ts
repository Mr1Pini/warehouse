import { apiClient } from "./client";
import type { Product } from "./types";

export interface ProductPayload {
  sku: string;
  name: string;
  category: string;
  purchase_price: number;
  selling_price: number;
  min_threshold: number;
  supplier_id?: string | null;
}

export interface ProductQuery {
  search?: string;
  category?: string;
}

export async function fetchProducts(query: ProductQuery = {}): Promise<Product[]> {
  const { data } = await apiClient.get<Product[]>("/products", { params: query });
  return data;
}

export async function createProduct(payload: ProductPayload): Promise<Product> {
  const { data } = await apiClient.post<Product>("/products", payload);
  return data;
}

export async function updateProduct(
  id: string,
  payload: Partial<ProductPayload> & { is_active?: boolean },
): Promise<Product> {
  const { data } = await apiClient.patch<Product>(`/products/${id}`, payload);
  return data;
}
