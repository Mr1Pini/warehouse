import { memo } from "react";
import { cx } from "../lib/cx";
import { LogoMark } from "./LogoMark";

export interface LogoProps {
  tone?: "light" | "dark";
  size?: "md" | "lg";
  className?: string;
}

const markSizes = { md: 36, lg: 56 } as const;
const wordmarkClasses = { md: "text-base", lg: "text-2xl" } as const;

export const Logo = memo(function Logo({ tone = "dark", size = "md", className }: LogoProps) {
  const isLight = tone === "light";
  return (
    <span className={cx("flex items-center gap-3", className)}>
      <LogoMark size={markSizes[size]} />
      <span className="flex flex-col leading-none">
        <span className={cx("font-display tracking-tight", wordmarkClasses[size], isLight ? "text-sidebar-text" : "text-ink-900")}>
          Tiger Tea
        </span>
        <span className={cx("mt-1 text-xs", isLight ? "text-sidebar-muted" : "text-ink-500")}>Inventory</span>
      </span>
    </span>
  );
});
