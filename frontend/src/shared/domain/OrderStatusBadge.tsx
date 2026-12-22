import { memo } from "react";
import { Badge } from "../ui/Badge";
import type { BadgeTone } from "../ui/Badge";
import { orderStatusLabels } from "./labels";
import type { OrderStatus } from "./types";

const tones: Record<OrderStatus, BadgeTone> = {
  DRAFT: "neutral",
  SENT: "info",
  RECEIVED: "success",
  CANCELLED: "danger",
};

export const OrderStatusBadge = memo(function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={tones[status]}>{orderStatusLabels[status]}</Badge>;
});
