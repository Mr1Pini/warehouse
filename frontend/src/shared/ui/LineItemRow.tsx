import { memo } from "react";
import type { HTMLAttributes } from "react";
import { cx } from "../lib/cx";
import { Button } from "./Button";

export interface LineItemRowProps extends HTMLAttributes<HTMLDivElement> {
  onRemove?: () => void;
  removeLabel?: string;
  removeDisabledReason?: string | null;
}

export const LineItemRow = memo(function LineItemRow({
  onRemove,
  removeLabel = "Прибрати позицію",
  removeDisabledReason,
  className,
  children,
  ...rest
}: LineItemRowProps) {
  return (
    <div className={cx("grid items-start gap-3 rounded-2xl border border-ink-200 bg-ink-50/60 p-3", className)} {...rest}>
      {children}
      {onRemove && (
        <div className="flex flex-col gap-1.5">
          <span aria-hidden="true" className="hidden h-5 sm:block" />
          <Button variant="ghost" icon="trash" aria-label={removeLabel} disabledReason={removeDisabledReason} onClick={onRemove} />
        </div>
      )}
    </div>
  );
});
