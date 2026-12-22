import type { Transaction } from "../../shared/domain";

export function describeTransaction(transaction: Pick<Transaction, "supplier" | "reason">): string {
  return transaction.supplier?.name ?? transaction.reason ?? "-";
}
