import { apiClient } from "./client";
import type {
  FinancialSummary,
  MarginCategory,
  MarginProduct,
  SalesTrend,
  StaleProduct,
  SupplierRating,
  TopProduct,
} from "./types";

export async function fetchTopProducts(
  params: { from?: string; to?: string; limit?: number } = {},
): Promise<TopProduct[]> {
  const { data } = await apiClient.get<TopProduct[]>("/analytics/top-products", { params });
  return data;
}

export async function fetchStaleProducts(days = 30): Promise<{ days: number; items: StaleProduct[] }> {
  const { data } = await apiClient.get<{ days: number; items: StaleProduct[] }>(
    "/analytics/stale-products",
    { params: { days } },
  );
  return data;
}

export async function fetchSalesTrend(
  params: { from?: string; to?: string; groupBy?: "day" | "week" } = {},
): Promise<SalesTrend> {
  const { data } = await apiClient.get<SalesTrend>("/analytics/sales-trend", { params });
  return data;
}

export async function fetchExpensesTrend(
  params: { from?: string; to?: string; groupBy?: "day" | "week" } = {},
): Promise<SalesTrend> {
  const { data } = await apiClient.get<SalesTrend>("/analytics/expenses-trend", { params });
  return data;
}

export async function fetchMargin(): Promise<{ products: MarginProduct[]; categories: MarginCategory[] }> {
  const { data } = await apiClient.get<{ products: MarginProduct[]; categories: MarginCategory[] }>(
    "/analytics/margin",
  );
  return data;
}

export async function fetchFinancialSummary(
  params: { from?: string; to?: string } = {},
): Promise<FinancialSummary> {
  const { data } = await apiClient.get<FinancialSummary>("/analytics/financial-summary", { params });
  return data;
}

export async function fetchSuppliersRating(): Promise<SupplierRating[]> {
  const { data } = await apiClient.get<SupplierRating[]>("/analytics/suppliers-rating");
  return data;
}
