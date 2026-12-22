import { http } from "../../shared/api/http";
import type { Transaction } from "../../shared/domain";

export interface IncomingInput {
  supplier_id: string;
  items: { product_id: string; ordered_quantity: number; quantity: number; price?: number; expires_on?: string }[];
}

export interface WriteOffInput {
  reason: string;
  items: { product_id: string; quantity: number }[];
}

export const EXPIRED_REASON = "Закінчився термін придатності";

export const writeOffReasons = [
  EXPIRED_REASON,
  "Розлито або пошкоджено",
  "Невдалий напій",
  "Пошкоджена упаковка",
  "Дегустація",
];

export async function createIncoming(input: IncomingInput): Promise<Transaction> {
  const { data } = await http.post<Transaction>("/transactions/incoming", input);
  return data;
}

export async function createWriteOff(input: WriteOffInput): Promise<Transaction> {
  const { data } = await http.post<Transaction>("/transactions/write-off", input);
  return data;
}
