import { useQuery } from "@tanstack/react-query";
import { http } from "../../shared/api/http";
import { queryKeys } from "../../shared/api/queryKeys";
import type { InventorySession, Paginated } from "../../shared/domain";

export interface InventoryInput {
  note?: string;
  counts: { product_id: string; actual_qty: number; expected_qty: number }[];
}

export async function createInventorySession(input: InventoryInput): Promise<InventorySession> {
  const { data } = await http.post<InventorySession>("/inventory/sessions", input);
  return data;
}

export async function fetchInventorySessions(page: number): Promise<Paginated<InventorySession>> {
  const { data } = await http.get<Paginated<InventorySession>>("/inventory/sessions", { params: { page } });
  return data;
}

export async function fetchInventorySession(id: string): Promise<InventorySession> {
  const { data } = await http.get<InventorySession>(`/inventory/sessions/${id}`);
  return data;
}

export function useInventorySessions(page: number) {
  return useQuery({
    queryKey: [...queryKeys.inventory, "list", page],
    queryFn: () => fetchInventorySessions(page),
    placeholderData: (previous) => previous,
  });
}

export function useInventorySession(id: string | undefined) {
  return useQuery({
    queryKey: [...queryKeys.inventory, "detail", id],
    queryFn: () => fetchInventorySession(id!),
    enabled: Boolean(id),
  });
}
