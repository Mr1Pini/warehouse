import { memo } from "react";
import type { MenuItem } from "../../shared/domain";
import { formatMoney } from "../../shared/lib/format";
import { Button } from "../../shared/ui";

export interface SaleCartProps {
  lines: { item: MenuItem; quantity: number }[];
  onChange: (menuItemId: string, quantity: number) => void;
}

export const SaleCart = memo(function SaleCart({ lines, onChange }: SaleCartProps) {
  if (lines.length === 0) {
    return <p className="py-6 text-center text-sm text-ink-500">Оберіть напої в меню, щоб додати їх у чек</p>;
  }

  return (
    <ul className="flex flex-col divide-y divide-ink-100">
      {lines.map(({ item, quantity }) => (
        <li key={item.id} className="flex items-center justify-between gap-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{item.name}</p>
            <p className="text-xs text-ink-500">{formatMoney(item.price * quantity)}</p>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="secondary" size="sm" aria-label={`Менше: ${item.name}`} onClick={() => onChange(item.id, quantity - 1)}>
              −
            </Button>
            <span className="w-8 text-center text-sm font-semibold tabular-nums" aria-live="polite">
              {quantity}
            </span>
            <Button
              variant="secondary"
              size="sm"
              aria-label={`Більше: ${item.name}`}
              disabled={quantity >= item.available_portions}
              onClick={() => onChange(item.id, quantity + 1)}
            >
              +
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
});
