import { useQuery } from "@tanstack/react-query";
import { http } from "../../shared/api/http";
import { queryKeys } from "../../shared/api/queryKeys";
import type { Product, ProductRef, StockBatch, StockStatus, Unit } from "../../shared/domain";
import type { DayRange } from "../../shared/lib/period";

export interface ProductFilters {
  search?: string;
  category?: string;
  status?: StockStatus;
  include_inactive?: boolean;
}

export interface ProductInput {
  sku: string;
  barcode: string | null;
  name: string;
  category: string;
  unit: Unit;
  purchase_price: number;
  min_threshold: number;
  par_level: number;
  shelf_life_days: number | null;
  supplier_id: string | null;
  is_active?: boolean;
}

export interface MovementPoint {
  date: string;
  incoming: number;
  outgoing: number;
  balance: number;
}

export interface ProductMovement {
  days: number;
  series: MovementPoint[];
  daily_usage: number;
  days_left: number | null;
  used_in: { id: string; name: string; is_active: boolean; quantity: number }[];
  batches: StockBatch[];
}

export interface ExpiringBatch extends StockBatch {
  product: ProductRef & { purchase_price: number };
  value: number;
}

export async function fetchProducts(filters: ProductFilters = {}): Promise<Product[]> {
  const { data } = await http.get<Product[]>("/products", {
    params: { ...filters, include_inactive: filters.include_inactive ? "true" : undefined },
  });
  return data;
}

export async function fetchProduct(id: string): Promise<Product> {
  const { data } = await http.get<Product>(`/products/${id}`);
  return data;
}

export async function fetchProductByBarcode(barcode: string): Promise<Product> {
  const { data } = await http.get<Product>(`/products/barcode/${encodeURIComponent(barcode)}`);
  return data;
}

export async function fetchCategories(): Promise<string[]> {
  const { data } = await http.get<string[]>("/products/categories");
  return data;
}

export async function createProduct(input: ProductInput): Promise<Product> {
  const { data } = await http.post<Product>("/products", input);
  return data;
}

export async function updateProduct(id: string, input: Partial<ProductInput>): Promise<Product> {
  const { data } = await http.patch<Product>(`/products/${id}`, input);
  return data;
}

export async function fetchProductMovement(id: string, days: DayRange): Promise<ProductMovement> {
  const { data } = await http.get<ProductMovement>(`/products/${id}/movement`, { params: { days } });
  return data;
}

export async function fetchExpiringBatches(): Promise<ExpiringBatch[]> {
  const { data } = await http.get<{ items: ExpiringBatch[] }>("/products/expiring");
  return data.items;
}

export async function assignBarcode(id: string): Promise<Product> {
  const { data } = await http.post<Product>(`/products/${id}/barcode`);
  return data;
}

export interface ProductsQueryOptions {
  enabled?: boolean;
}

export function useProducts(filters: ProductFilters = {}, { enabled = true }: ProductsQueryOptions = {}) {
  return useQuery({ queryKey: [...queryKeys.products, "list", filters], queryFn: () => fetchProducts(filters), enabled });
}

export function useProduct(id: string | undefined) {
  return useQuery({
    queryKey: [...queryKeys.products, "detail", id],
    queryFn: () => fetchProduct(id!),
    enabled: Boolean(id),
  });
}

export function useCategories() {
  return useQuery({ queryKey: queryKeys.categories, queryFn: fetchCategories });
}

export function useProductMovement(id: string | undefined, days: DayRange) {
  return useQuery({
    queryKey: [...queryKeys.products, "movement", id, days],
    queryFn: () => fetchProductMovement(id!, days),
    enabled: Boolean(id),
    placeholderData: (previous) => previous,
  });
}

export function useExpiringBatches() {
  return useQuery({ queryKey: [...queryKeys.products, "expiring"], queryFn: fetchExpiringBatches });
}
