import { memo } from "react";
import { Icon } from "../../shared/ui";
import { shortcutLabel } from "./shortcutLabel";

export interface SearchTriggerProps {
  onOpen: () => void;
}

export const SearchTrigger = memo(function SearchTrigger({ onOpen }: SearchTriggerProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-keyshortcuts="Control+K Meta+K"
      className="flex h-10 w-full max-w-sm items-center gap-2 rounded-full border border-ink-200 bg-white/70 px-4 text-sm text-ink-500 transition-colors hover:border-ink-300 hover:text-ink-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
    >
      <Icon name="search" size={18} />
      <span className="flex-1 truncate text-left">Знайти інгредієнт, розділ або постачальника</span>
      <kbd className="hidden rounded-md border border-ink-200 bg-ink-50 px-1.5 font-sans text-xs text-ink-600 sm:inline">{shortcutLabel}</kbd>
    </button>
  );
});
