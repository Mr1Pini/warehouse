import { memo, useMemo } from "react";
import type { MenuItem } from "../../shared/domain";
import { formatMoney } from "../../shared/lib/format";
import { cx } from "../../shared/lib/cx";
import { groupByCategory } from "../../shared/lib/groupByCategory";

export interface MenuPickerProps {
  items: MenuItem[];
  cart: Record<string, number>;
  onAdd: (menuItemId: string) => void;
}

export const MenuPicker = memo(function MenuPicker({ items, cart, onAdd }: MenuPickerProps) {
  const groups = useMemo(() => groupByCategory(items), [items]);

  return (
    <div className="flex flex-col gap-5">
      {groups.map(([category, categoryItems]) => (
        <section key={category} aria-label={category} className="flex flex-col gap-2">
          <h3 className="text-sm font-medium text-ink-600">{category}</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {categoryItems.map((item) => {
              const inCart = cart[item.id] ?? 0;
              const remaining = item.available_portions - inCart;
              const isSoldOut = remaining <= 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isSoldOut}
                  onClick={() => onAdd(item.id)}
                  className={cx(
                    "flex min-h-24 flex-col justify-between gap-2 rounded-2xl border p-3 text-left transition-colors",
                    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent",
                    inCart > 0 ? "border-tiger bg-accent-soft" : "border-ink-200 bg-white hover:border-accent",
                    "disabled:cursor-not-allowed disabled:opacity-60",
                  )}
                >
                  <span className="text-sm font-medium leading-snug text-ink-900">{item.name}</span>
                  <span className="flex items-end justify-between gap-2 text-xs">
                    <span className="font-semibold text-ink-900">{formatMoney(item.price)}</span>
                    <span className={isSoldOut ? "text-status-danger" : "text-ink-500"}>
                      {isSoldOut ? `Закінчилось: ${item.limiting_product ?? "інгредієнти"}` : `ще ${remaining}`}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
});
