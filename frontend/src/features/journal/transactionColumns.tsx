import { TransactionTypeBadge } from "../../shared/domain";
import type { Transaction } from "../../shared/domain";
import { formatDateTime, shortId } from "../../shared/lib/format";
import { TextLink } from "../../shared/ui";
import type { Column } from "../../shared/ui";
import { describeTransaction } from "./describeTransaction";

export const transactionColumns: Column<Transaction>[] = [
  {
    key: "id",
    header: "Документ",
    render: (transaction) => <TextLink to={`/transactions/${transaction.id}`}>{shortId(transaction.id)}</TextLink>,
  },
  { key: "date", header: "Дата", render: (transaction) => formatDateTime(transaction.created_at) },
  { key: "type", header: "Тип", render: (transaction) => <TransactionTypeBadge type={transaction.type} /> },
  { key: "details", header: "Постачальник / причина", className: "max-w-xs truncate", render: describeTransaction },
  { key: "user", header: "Працівник", render: (transaction) => transaction.user.full_name },
];
