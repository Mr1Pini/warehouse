import { memo } from "react";
import type { InputHTMLAttributes, ReactNode, Ref } from "react";
import { cx } from "../lib/cx";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: ReactNode;
  hint?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

export const Checkbox = memo(function Checkbox({ label, hint, className, ...rest }: CheckboxProps) {
  return (
    <label className={cx("flex cursor-pointer items-start gap-3", className)}>
      <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 rounded border-ink-300 accent-accent" {...rest} />
      <span className="flex flex-col">
        <span className="text-sm font-medium text-ink-900">{label}</span>
        {hint && <span className="text-xs text-ink-500">{hint}</span>}
      </span>
    </label>
  );
});
