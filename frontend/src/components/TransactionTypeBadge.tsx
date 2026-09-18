import type { TransactionType } from "../api/types";

export const transactionTypeLabels: Record<TransactionType, string> = {
  INCOMING: "Прихід",
  OUTGOING: "Продаж",
  WRITE_OFF: "Списання",
  ADJUSTMENT: "Коригування",
};

const typeStyles: Record<TransactionType, string> = {
  INCOMING: "bg-green-50 text-status-ok",
  OUTGOING: "bg-indigo-50 text-accent",
  WRITE_OFF: "bg-red-50 text-status-danger",
  ADJUSTMENT: "bg-amber-50 text-status-warning",
};

export default function TransactionTypeBadge({ type }: { type: TransactionType }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${typeStyles[type]}`}>
      {transactionTypeLabels[type]}
    </span>
  );
}
