import { useQuery } from "@tanstack/react-query";
import { http } from "../../shared/api/http";
import { queryKeys } from "../../shared/api/queryKeys";
import type { Supplier, Unit } from "../../shared/domain";

export interface SupplierInput {
  name: string;
  contact_info: string | null;
}

export interface SupplierDelivery {
  id: string;
  created_at: string;
  items_count: number;
  short_items: number;
  total_amount: number;
}

export interface SupplierDetails extends Supplier {
  products: { id: string; sku: string; name: string; unit: Unit; quantity: number; min_threshold: number }[];
  deliveries: SupplierDelivery[];
}

export async function fetchSuppliers(): Promise<Supplier[]> {
  const { data } = await http.get<Supplier[]>("/suppliers");
  return data;
}

export async function fetchSupplier(id: string): Promise<SupplierDetails> {
  const { data } = await http.get<SupplierDetails>(`/suppliers/${id}`);
  return data;
}

export async function createSupplier(input: SupplierInput): Promise<Supplier> {
  const { data } = await http.post<Supplier>("/suppliers", input);
  return data;
}

export async function updateSupplier(id: string, input: SupplierInput): Promise<Supplier> {
  const { data } = await http.patch<Supplier>(`/suppliers/${id}`, input);
  return data;
}

export async function deleteSupplier(id: string): Promise<void> {
  await http.delete(`/suppliers/${id}`);
}

export function useSuppliers() {
  return useQuery({ queryKey: [...queryKeys.suppliers, "list"], queryFn: fetchSuppliers });
}

export function useSupplier(id: string | undefined) {
  return useQuery({
    queryKey: [...queryKeys.suppliers, "detail", id],
    queryFn: () => fetchSupplier(id!),
    enabled: Boolean(id),
  });
}
