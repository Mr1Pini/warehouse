import { memo } from "react";
import { Link } from "react-router-dom";
import type { LinkProps } from "react-router-dom";
import { cx } from "../lib/cx";

export type TextLinkProps = LinkProps;

export const TextLink = memo(function TextLink({ className, ...rest }: TextLinkProps) {
  return <Link className={cx("font-medium text-accent hover:underline", className)} {...rest} />;
});
