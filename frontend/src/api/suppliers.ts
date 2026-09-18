import { apiClient } from "./client";
import type { Supplier } from "./types";

export interface SupplierPayload {
  name: string;
  contact_info?: string | null;
}

export async function fetchSuppliers(search?: string): Promise<Supplier[]> {
  const { data } = await apiClient.get<Supplier[]>("/suppliers", {
    params: search ? { search } : undefined,
  });
  return data;
}

export async function createSupplier(payload: SupplierPayload): Promise<Supplier> {
  const { data } = await apiClient.post<Supplier>("/suppliers", payload);
  return data;
}

export async function updateSupplier(id: string, payload: Partial<SupplierPayload>): Promise<Supplier> {
  const { data } = await apiClient.patch<Supplier>(`/suppliers/${id}`, payload);
  return data;
}

export async function deleteSupplier(id: string): Promise<void> {
  await apiClient.delete(`/suppliers/${id}`);
}
