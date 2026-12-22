import { memo, useId } from "react";
import type { ButtonHTMLAttributes } from "react";
import { cx } from "../lib/cx";
import { buttonClassName } from "./buttonClassName";
import type { ButtonSize, ButtonVariant } from "./buttonClassName";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  loading?: boolean;
  disabledReason?: string | null;
  fullWidth?: boolean;
}

export const Button = memo(function Button({
  variant = "primary",
  size = "md",
  icon,
  loading = false,
  disabled,
  disabledReason,
  fullWidth = false,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  const hintId = useId();
  const isDisabled = disabled || loading || Boolean(disabledReason);

  const button = (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      aria-describedby={disabledReason ? hintId : undefined}
      className={cx(buttonClassName(variant, size), fullWidth && "w-full", className)}
      {...rest}
    >
      {icon && <Icon name={icon} size={size === "sm" ? 16 : 18} />}
      {loading ? "Зачекайте..." : children}
    </button>
  );

  if (!disabledReason) {
    return button;
  }

  return (
    <span className={cx("flex-col items-start gap-1", fullWidth ? "flex w-full" : "inline-flex")}>
      {button}
      <span id={hintId} className="text-xs text-ink-500">
        {disabledReason}
      </span>
    </span>
  );
});
