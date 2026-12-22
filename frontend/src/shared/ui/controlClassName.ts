import { cx } from "../lib/cx";

export function controlClassName(invalid?: boolean, className?: string) {
  return cx(
    "h-10 w-full rounded-xl border bg-white px-3 text-sm text-ink-900 transition-colors placeholder:text-ink-400",
    "focus:outline-none focus:ring-2 focus:ring-accent/30 disabled:bg-ink-50 disabled:text-ink-500",
    invalid ? "border-status-danger focus:border-status-danger" : "border-ink-300 focus:border-accent",
    className,
  );
}
