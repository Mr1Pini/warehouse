import { memo } from "react";
import { Badge } from "../ui/Badge";
import type { BadgeTone } from "../ui/Badge";
import { transactionTypeLabels } from "./labels";
import type { TransactionType } from "./types";

const tones: Record<TransactionType, BadgeTone> = {
  INCOMING: "success",
  CONSUMPTION: "info",
  WRITE_OFF: "danger",
  ADJUSTMENT: "warning",
};

export const TransactionTypeBadge = memo(function TransactionTypeBadge({ type }: { type: TransactionType }) {
  return <Badge tone={tones[type]}>{transactionTypeLabels[type]}</Badge>;
});
