import { memo } from "react";
import { Badge } from "../ui/Badge";
import type { BadgeTone } from "../ui/Badge";
import { stockStatusLabels } from "./labels";
import type { StockStatus } from "./types";

const tones: Record<StockStatus, BadgeTone> = { DEFICIT: "danger", REORDER: "warning", OK: "success" };

export const StockStatusBadge = memo(function StockStatusBadge({ status }: { status: StockStatus }) {
  return <Badge tone={tones[status]}>{stockStatusLabels[status]}</Badge>;
});
