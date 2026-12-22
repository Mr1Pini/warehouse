import { memo } from "react";
import type { Unit } from "../../shared/domain";
import { formatQuantity } from "../../shared/lib/format";
import type { ProductMovement } from "./api";

export interface UsedInListProps {
  drinks: ProductMovement["used_in"];
  unit: Unit;
}

export const UsedInList = memo(function UsedInList({ drinks, unit }: UsedInListProps) {
  if (drinks.length === 0) {
    return <p className="text-sm text-ink-500">Не входить до жодного рецепта</p>;
  }

  return (
    <ul className="flex flex-col divide-y divide-ink-100">
      {drinks.map((drink) => (
        <li key={drink.id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
          <span className={drink.is_active ? "font-medium" : "text-ink-500"}>
            {drink.name}
            {!drink.is_active && " · не продається"}
          </span>
          <span className="tabular-nums text-ink-600">{formatQuantity(drink.quantity, unit)} на порцію</span>
        </li>
      ))}
    </ul>
  );
});
