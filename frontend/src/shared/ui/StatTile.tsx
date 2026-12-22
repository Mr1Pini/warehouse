import { memo } from "react";
import type { ReactNode } from "react";
import { cx } from "../lib/cx";

export interface StatTileProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "default" | "danger" | "warning" | "success";
}

const toneClasses = {
  default: "text-ink-900",
  danger: "text-status-danger",
  warning: "text-status-warning",
  success: "text-status-ok",
};

export const StatTile = memo(function StatTile({ label, value, hint, tone = "default" }: StatTileProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-cup border border-ink-200 bg-white p-4 shadow-card sm:p-5">
      <p className="text-sm text-ink-600">{label}</p>
      <p className={cx("truncate text-3xl font-semibold tracking-tight tabular-nums", toneClasses[tone])}>{value}</p>
      {hint && <p className="text-xs text-ink-500">{hint}</p>}
    </div>
  );
});
