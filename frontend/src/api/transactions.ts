import { apiClient } from "./client";
import type { Transaction, TransactionListResponse } from "./types";

export interface IncomingItemPayload {
  product_id: string;
  ordered_quantity: number;
  quantity: number;
  price?: number;
}

export interface OutgoingItemPayload {
  product_id: string;
  quantity: number;
  price?: number;
}

export interface TransactionFilters {
  from?: string;
  to?: string;
  type?: string;
  search?: string;
  product_id?: string;
  page?: number;
}

export async function fetchTransactions(filters: TransactionFilters = {}): Promise<TransactionListResponse> {
  const { data } = await apiClient.get<TransactionListResponse>("/transactions", { params: filters });
  return data;
}

export async function fetchTransaction(id: string): Promise<Transaction> {
  const { data } = await apiClient.get<Transaction>(`/transactions/${id}`);
  return data;
}

export async function createIncoming(payload: {
  supplier_id: string;
  items: IncomingItemPayload[];
}): Promise<Transaction> {
  const { data } = await apiClient.post<Transaction>("/transactions/incoming", payload);
  return data;
}

export async function createOutgoing(payload: {
  client_name: string;
  items: OutgoingItemPayload[];
}): Promise<Transaction> {
  const { data } = await apiClient.post<Transaction>("/transactions/outgoing", payload);
  return data;
}

export async function createWriteOff(payload: {
  reason: string;
  items: OutgoingItemPayload[];
}): Promise<Transaction> {
  const { data } = await apiClient.post<Transaction>("/transactions/write-off", payload);
  return data;
}
