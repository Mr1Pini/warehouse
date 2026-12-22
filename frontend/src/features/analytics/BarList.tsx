import { memo } from "react";

export interface BarListItem {
  key: string;
  label: string;
  value: number;
  caption?: string;
}

export interface BarListProps {
  items: BarListItem[];
  formatValue: (value: number) => string;
  empty: string;
}

export const BarList = memo(function BarList({ items, formatValue, empty }: BarListProps) {
  const max = Math.max(...items.map((item) => item.value), 0);
  if (items.length === 0 || max === 0) {
    return <p className="py-6 text-center text-sm text-ink-500">{empty}</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item.key} className="flex flex-col gap-1" title={`${item.label}: ${formatValue(item.value)}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-ink-900">
              {item.label}
              {item.caption && <span className="text-ink-500"> · {item.caption}</span>}
            </span>
            <span className="shrink-0 font-medium tabular-nums">{formatValue(item.value)}</span>
          </div>
          <div className="h-2 rounded bg-ink-100" aria-hidden="true">
            <div className="h-2 rounded bg-accent" style={{ width: `${(item.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
});
