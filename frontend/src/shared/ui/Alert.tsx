import { memo } from "react";
import type { ReactNode } from "react";
import { cx } from "../lib/cx";

export interface AlertProps {
  tone?: "danger" | "warning" | "success" | "info";
  title?: string;
  children: ReactNode;
}

const toneClasses = {
  danger: "border-status-danger/30 bg-status-danger-soft text-status-danger",
  warning: "border-status-warning/30 bg-status-warning-soft text-status-warning",
  success: "border-status-ok/30 bg-status-ok-soft text-status-ok",
  info: "border-accent/20 bg-accent-soft text-accent",
};

export const Alert = memo(function Alert({ tone = "info", title, children }: AlertProps) {
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cx("rounded-xl border px-4 py-3 text-sm", toneClasses[tone])}>
      {title && <p className="font-semibold">{title}</p>}
      <div>{children}</div>
    </div>
  );
});
