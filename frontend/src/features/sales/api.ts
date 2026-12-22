import { useQuery } from "@tanstack/react-query";
import { http } from "../../shared/api/http";
import { queryKeys } from "../../shared/api/queryKeys";
import type { Paginated, Sale, Unit } from "../../shared/domain";

export interface SaleLineInput {
  menu_item_id: string;
  quantity: number;
}

export interface SalePreview {
  ingredients: { product_id: string; name: string; unit: Unit; required: number; available: number; enough: boolean }[];
  revenue: number;
  cost: number;
  can_submit: boolean;
}

export interface SalesFilters {
  from?: string;
  to?: string;
  page?: number;
}

export async function previewSale(items: SaleLineInput[]): Promise<SalePreview> {
  const { data } = await http.post<SalePreview>("/sales/preview", { items });
  return data;
}

export async function createSale(input: { items: SaleLineInput[]; note?: string }): Promise<Sale> {
  const { data } = await http.post<Sale>("/sales", input);
  return data;
}

export async function fetchSales(filters: SalesFilters): Promise<Paginated<Sale>> {
  const { data } = await http.get<Paginated<Sale>>("/sales", { params: filters });
  return data;
}

export async function fetchSale(id: string): Promise<Sale> {
  const { data } = await http.get<Sale>(`/sales/${id}`);
  return data;
}

export function useSales(filters: SalesFilters) {
  return useQuery({
    queryKey: [...queryKeys.sales, "list", filters],
    queryFn: () => fetchSales(filters),
    placeholderData: (previous) => previous,
  });
}

export function useSalePreview(lines: SaleLineInput[]) {
  return useQuery({
    queryKey: [...queryKeys.sales, "preview", lines],
    queryFn: () => previewSale(lines),
    enabled: lines.length > 0,
  });
}

export function useSale(id: string | undefined) {
  return useQuery({ queryKey: [...queryKeys.sales, "detail", id], queryFn: () => fetchSale(id!), enabled: Boolean(id) });
}
