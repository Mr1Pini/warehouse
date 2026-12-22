import { memo } from "react";
import type { HTMLAttributes } from "react";
import { cx } from "../lib/cx";

export type ErrorTextProps = HTMLAttributes<HTMLParagraphElement>;

export const ErrorText = memo(function ErrorText({ className, ...rest }: ErrorTextProps) {
  return <p role="alert" className={cx("text-xs text-status-danger", className)} {...rest} />;
});
