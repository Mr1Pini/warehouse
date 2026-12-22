import { useQuery } from "@tanstack/react-query";
import { http } from "../../shared/api/http";
import { queryKeys } from "../../shared/api/queryKeys";
import type { Paginated, Transaction, TransactionType } from "../../shared/domain";

export interface TransactionFilters {
  from?: string;
  to?: string;
  type?: TransactionType;
  search?: string;
  product_id?: string;
  page?: number;
}

export async function fetchTransactions(filters: TransactionFilters): Promise<Paginated<Transaction>> {
  const { data } = await http.get<Paginated<Transaction>>("/transactions", { params: filters });
  return data;
}

export async function fetchTransaction(id: string): Promise<Transaction> {
  const { data } = await http.get<Transaction>(`/transactions/${id}`);
  return data;
}

export function useTransactions(filters: TransactionFilters) {
  return useQuery({
    queryKey: [...queryKeys.transactions, "list", filters],
    queryFn: () => fetchTransactions(filters),
    placeholderData: (previous) => previous,
  });
}

export function useTransaction(id: string | undefined) {
  return useQuery({
    queryKey: [...queryKeys.transactions, "detail", id],
    queryFn: () => fetchTransaction(id!),
    enabled: Boolean(id),
  });
}
