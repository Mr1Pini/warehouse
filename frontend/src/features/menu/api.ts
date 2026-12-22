import { useQuery } from "@tanstack/react-query";
import { http } from "../../shared/api/http";
import { queryKeys } from "../../shared/api/queryKeys";
import type { MenuItem } from "../../shared/domain";

export interface MenuFilters {
  search?: string;
  category?: string;
  include_inactive?: boolean;
}

export interface RecipeLineInput {
  product_id: string;
  quantity: number;
}

export interface MenuItemInput {
  name: string;
  category: string;
  price: number;
  is_active: boolean;
  recipe?: RecipeLineInput[];
}

export async function fetchMenu(filters: MenuFilters = {}): Promise<MenuItem[]> {
  const { data } = await http.get<MenuItem[]>("/menu", {
    params: { ...filters, include_inactive: filters.include_inactive ? "true" : undefined },
  });
  return data;
}

export async function fetchMenuItem(id: string): Promise<MenuItem> {
  const { data } = await http.get<MenuItem>(`/menu/${id}`);
  return data;
}

export async function createMenuItem(input: MenuItemInput): Promise<MenuItem> {
  const { data } = await http.post<MenuItem>("/menu", input);
  return data;
}

export async function updateMenuItem(id: string, input: Partial<MenuItemInput>): Promise<MenuItem> {
  const { data } = await http.patch<MenuItem>(`/menu/${id}`, input);
  return data;
}

export function useMenu(filters: MenuFilters = {}) {
  return useQuery({ queryKey: [...queryKeys.menu, "list", filters], queryFn: () => fetchMenu(filters) });
}

export function useMenuItem(id: string | undefined) {
  return useQuery({
    queryKey: [...queryKeys.menu, "detail", id],
    queryFn: () => fetchMenuItem(id!),
    enabled: Boolean(id),
  });
}
