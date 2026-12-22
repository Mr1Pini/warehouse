import { useQuery } from "@tanstack/react-query";
import { http } from "../../shared/api/http";
import { queryKeys } from "../../shared/api/queryKeys";
import type { OrderStatus, Paginated, PurchaseOrder, StockStatus, Transaction, Unit } from "../../shared/domain";

export interface OrderSuggestionItem {
  product_id: string;
  sku: string;
  name: string;
  unit: Unit;
  quantity: number;
  min_threshold: number;
  par_level: number;
  suggested_quantity: number;
  price: number;
  total: number;
  status: StockStatus;
  already_ordered: boolean;
}

export interface OrderSuggestion {
  supplier: { id: string; name: string } | null;
  items: OrderSuggestionItem[];
  total_amount: number;
}

export interface OrderLineInput {
  product_id: string;
  quantity: number;
  price?: number;
  expires_on?: string;
}

export async function fetchSuggestions(): Promise<OrderSuggestion[]> {
  const { data } = await http.get<OrderSuggestion[]>("/purchase-orders/suggestions");
  return data;
}

export async function generateOrders(supplierIds?: string[]): Promise<PurchaseOrder[]> {
  const { data } = await http.post<PurchaseOrder[]>("/purchase-orders/generate", supplierIds ? { supplier_ids: supplierIds } : {});
  return data;
}

export async function createOrder(input: { supplier_id: string; note?: string; items: OrderLineInput[] }): Promise<PurchaseOrder> {
  const { data } = await http.post<PurchaseOrder>("/purchase-orders", input);
  return data;
}

export async function fetchOrders(filters: { status?: OrderStatus; page?: number }): Promise<Paginated<PurchaseOrder>> {
  const { data } = await http.get<Paginated<PurchaseOrder>>("/purchase-orders", { params: filters });
  return data;
}

export async function fetchOrder(id: number): Promise<PurchaseOrder> {
  const { data } = await http.get<PurchaseOrder>(`/purchase-orders/${id}`);
  return data;
}

export async function updateOrder(id: number, input: { note?: string; items?: OrderLineInput[] }): Promise<PurchaseOrder> {
  const { data } = await http.patch<PurchaseOrder>(`/purchase-orders/${id}`, input);
  return data;
}

export async function sendOrder(id: number): Promise<PurchaseOrder> {
  const { data } = await http.post<PurchaseOrder>(`/purchase-orders/${id}/send`);
  return data;
}

export async function cancelOrder(id: number): Promise<PurchaseOrder> {
  const { data } = await http.post<PurchaseOrder>(`/purchase-orders/${id}/cancel`);
  return data;
}

export async function receiveOrder(id: number, items: OrderLineInput[]): Promise<Transaction> {
  const { data } = await http.post<Transaction>(`/purchase-orders/${id}/receive`, { items });
  return data;
}

export function useSuggestions() {
  return useQuery({ queryKey: [...queryKeys.orders, "suggestions"], queryFn: fetchSuggestions });
}

export function useOrders(filters: { status?: OrderStatus; page?: number }) {
  return useQuery({
    queryKey: [...queryKeys.orders, "list", filters],
    queryFn: () => fetchOrders(filters),
    placeholderData: (previous) => previous,
  });
}

export function useOrder(id: number | undefined) {
  return useQuery({
    queryKey: [...queryKeys.orders, "detail", id],
    queryFn: () => fetchOrder(id!),
    enabled: id !== undefined && Number.isInteger(id),
  });
}
