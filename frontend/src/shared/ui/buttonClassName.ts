import { cx } from "../lib/cx";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "brand" | "inverse";
export type ButtonSize = "sm" | "md";

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-tapioca text-sidebar-text shadow-card hover:bg-tapioca-raised",
  secondary: "border border-ink-300 bg-white text-ink-900 hover:border-ink-400 hover:bg-ink-50",
  ghost: "text-ink-700 hover:bg-ink-100",
  danger: "bg-status-danger text-white hover:bg-status-danger-hover",
  brand: "bg-tiger text-tapioca hover:bg-tiger-light focus-visible:outline-tiger-light",
  inverse: "border border-tapioca-line text-sidebar-text hover:border-sidebar-muted hover:bg-tapioca-raised focus-visible:outline-tiger-light",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 px-3.5 text-sm",
  md: "h-10 gap-2 px-5 text-sm",
};

export const buttonClassName = (variant: ButtonVariant = "primary", size: ButtonSize = "md") =>
  cx(
    "inline-flex shrink-0 items-center justify-center rounded-full font-medium transition-colors",
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
    "disabled:cursor-not-allowed disabled:opacity-50",
    variantClasses[variant],
    sizeClasses[size],
  );
