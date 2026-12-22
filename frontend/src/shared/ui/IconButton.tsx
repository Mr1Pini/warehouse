import { memo } from "react";
import type { ButtonHTMLAttributes, Ref } from "react";
import { cx } from "../lib/cx";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";
import { iconButtonClassName, iconSizes } from "./iconButtonClassName";
import type { IconButtonTone } from "./iconButtonClassName";

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  icon: IconName;
  label: string;
  tone?: IconButtonTone;
  ref?: Ref<HTMLButtonElement>;
}

export const IconButton = memo(function IconButton({ icon, label, tone = "surface", className, type = "button", ...rest }: IconButtonProps) {
  return (
    <button type={type} aria-label={label} title={label} className={cx(iconButtonClassName(tone), className)} {...rest}>
      <Icon name={icon} size={iconSizes[tone]} />
    </button>
  );
});
