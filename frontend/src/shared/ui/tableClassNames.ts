import { cx } from "../lib/cx";

export type RowTone = "danger" | "warning" | "highlight";

export const rowToneClasses: Record<RowTone, string> = {
  danger: "bg-status-danger-soft",
  warning: "bg-status-warning-soft",
  highlight: "bg-accent-soft",
};

export const tableScrollClassName = "relative overflow-x-auto";

export const tableHeadRowClassName = "border-b border-ink-200 bg-ink-50";

export const tableHeadCellClassName = (align: "left" | "right" = "left") =>
  cx("px-4 py-2.5 text-xs font-medium text-ink-600", align === "right" ? "text-right" : "text-left");

export const tableRowClassName = (tone?: RowTone) => cx("border-b border-ink-100 last:border-0", tone && rowToneClasses[tone]);
