import { memo } from "react";
import type { StockBatch } from "../../shared/domain";
import { Badge } from "../../shared/ui";

export const EXPIRY_WARNING_DAYS = 3;

export interface ExpiryBadgeProps {
  batch: Pick<StockBatch, "expires_at" | "days_left" | "is_expired">;
}

export const ExpiryBadge = memo(function ExpiryBadge({ batch }: ExpiryBadgeProps) {
  if (batch.is_expired) {
    return <Badge tone="danger">Прострочено</Badge>;
  }
  if (batch.days_left === null) {
    return <Badge>Без терміну</Badge>;
  }
  if (batch.days_left === 0) {
    return <Badge tone="warning">Спливає сьогодні</Badge>;
  }
  if (batch.days_left <= EXPIRY_WARNING_DAYS) {
    return <Badge tone="warning">Ще {batch.days_left} дн.</Badge>;
  }
  return <Badge tone="success">Придатний</Badge>;
});
