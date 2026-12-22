import { cx } from "../lib/cx";

export type IconButtonTone = "surface" | "sidebar";

const toneClasses: Record<IconButtonTone, string> = {
  surface: "h-10 w-10 text-ink-700 hover:bg-ink-100 focus-visible:outline-accent",
  sidebar: "h-9 w-9 text-sidebar-muted hover:bg-sidebar-active hover:text-sidebar-text focus-visible:outline-sidebar-accent",
};

export const iconSizes: Record<IconButtonTone, number> = { surface: 20, sidebar: 18 };

export const iconButtonClassName = (tone: IconButtonTone = "surface") =>
  cx(
    "inline-flex shrink-0 items-center justify-center rounded-full transition-colors",
    "focus-visible:outline focus-visible:outline-2",
    toneClasses[tone],
  );
