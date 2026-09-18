import { apiClient } from "./client";
import type { ExpectedQuantity, InventoryCheck, InventoryCheckListResponse } from "./types";

export interface CheckFilters {
  product_id?: string;
  from?: string;
  to?: string;
  page?: number;
}

export async function fetchExpectedQuantity(productId: string): Promise<ExpectedQuantity> {
  const { data } = await apiClient.get<ExpectedQuantity>(`/inventory/products/${productId}/expected`);
  return data;
}

export async function createCheck(payload: {
  product_id: string;
  actual_qty: number;
}): Promise<InventoryCheck> {
  const { data } = await apiClient.post<InventoryCheck>("/inventory/checks", payload);
  return data;
}

export async function fetchChecks(filters: CheckFilters = {}): Promise<InventoryCheckListResponse> {
  const { data } = await apiClient.get<InventoryCheckListResponse>("/inventory/checks", {
    params: filters,
  });
  return data;
}
