import { memo } from "react";
import { Link } from "react-router-dom";
import type { LinkProps } from "react-router-dom";
import { cx } from "../lib/cx";
import { buttonClassName } from "./buttonClassName";
import type { ButtonSize, ButtonVariant } from "./buttonClassName";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";

export interface LinkButtonProps extends LinkProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
}

export const LinkButton = memo(function LinkButton({ variant = "primary", size = "md", icon, className, children, ...rest }: LinkButtonProps) {
  return (
    <Link className={cx(buttonClassName(variant, size), className)} {...rest}>
      {icon && <Icon name={icon} size={size === "sm" ? 16 : 18} />}
      {children}
    </Link>
  );
});
