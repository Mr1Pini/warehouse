import { useQuery } from "@tanstack/react-query";
import { http } from "../../shared/api/http";
import { queryKeys } from "../../shared/api/queryKeys";
import type { StockStatus, Unit } from "../../shared/domain";
import type { PeriodValue } from "../../shared/lib/period";
import { FORECAST_USAGE_DAYS, STALE_AFTER_DAYS } from "../../shared/domain";

const TOP_DRINKS_LIMIT = 10;

export type GroupBy = "day" | "week";

export interface Summary {
  revenue: number;
  cost_of_goods: number;
  gross_profit: number;
  food_cost_percent: number;
  portions: number;
  sales_count: number;
  purchases: number;
  write_off_value: number;
  inventory_shortage_value: number;
  losses: number;
  losses_percent: number;
}

export interface SalesTrend {
  group_by: GroupBy;
  total_revenue: number;
  total_cost: number;
  total_portions: number;
  points: { period: string; revenue: number; cost: number; portions: number }[];
}

export interface PurchasesTrend {
  group_by: GroupBy;
  total_amount: number;
  points: { period: string; amount: number }[];
}

export interface TopDrink {
  id: string;
  name: string;
  category: string;
  portions: number;
  revenue: number;
  cost: number;
  profit: number;
  food_cost_percent: number;
}

export interface ForecastItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: Unit;
  quantity: number;
  min_threshold: number;
  par_level: number;
  status: StockStatus;
  daily_usage: number;
  days_left: number | null;
  runs_out_on: string | null;
}

export interface StaleItem {
  id: string;
  sku: string;
  name: string;
  unit: Unit;
  quantity: number;
  stock_value: number;
  last_used_at: string | null;
  days_without_use: number | null;
}

export interface Losses {
  total: number;
  by_reason: { reason: string; value: number }[];
  by_product: { id: string; name: string; unit: Unit; quantity: number; value: number }[];
}

export interface SupplierRating {
  id: string;
  name: string;
  rating: number | null;
  deliveries: number;
}

async function get<T>(path: string, params?: object): Promise<T> {
  const { data } = await http.get<T>(`/analytics/${path}`, { params });
  return data;
}

const analyticsKey = (name: string, params?: object) => [...queryKeys.analytics, name, params ?? {}];

export function useSummary(period: PeriodValue) {
  return useQuery({ queryKey: analyticsKey("summary", period), queryFn: () => get<Summary>("summary", period) });
}

export function useSalesTrend(period: PeriodValue, groupBy: GroupBy) {
  const params = { ...period, groupBy };
  return useQuery({ queryKey: analyticsKey("sales-trend", params), queryFn: () => get<SalesTrend>("sales-trend", params) });
}

export function usePurchasesTrend(period: PeriodValue, groupBy: GroupBy) {
  const params = { ...period, groupBy };
  return useQuery({
    queryKey: analyticsKey("purchases-trend", params),
    queryFn: () => get<PurchasesTrend>("purchases-trend", params),
  });
}

export function useTopDrinks(period: PeriodValue, limit = TOP_DRINKS_LIMIT) {
  const params = { ...period, limit };
  return useQuery({ queryKey: analyticsKey("top-drinks", params), queryFn: () => get<TopDrink[]>("top-drinks", params) });
}

export function useStockForecast(days = FORECAST_USAGE_DAYS) {
  return useQuery({
    queryKey: analyticsKey("stock-forecast", { days }),
    queryFn: () => get<{ days: number; items: ForecastItem[] }>("stock-forecast", { days }),
  });
}

export function useStaleProducts(days = STALE_AFTER_DAYS) {
  return useQuery({
    queryKey: analyticsKey("stale-products", { days }),
    queryFn: () => get<{ days: number; items: StaleItem[] }>("stale-products", { days }),
  });
}

export function useLosses(period: PeriodValue) {
  return useQuery({ queryKey: analyticsKey("losses", period), queryFn: () => get<Losses>("losses", period) });
}

export function useSuppliersRating() {
  return useQuery({ queryKey: analyticsKey("suppliers-rating"), queryFn: () => get<SupplierRating[]>("suppliers-rating") });
}
