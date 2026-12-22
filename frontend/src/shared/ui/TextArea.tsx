import { memo } from "react";
import type { Ref, TextareaHTMLAttributes } from "react";
import { cx } from "../lib/cx";
import { controlClassName } from "./controlClassName";
import { useControlDescription } from "./fieldDescription";

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
}

export const TextArea = memo(function TextArea({ invalid, className, id, rows = 3, ...rest }: TextAreaProps) {
  const description = useControlDescription(id, invalid);
  return <textarea id={id} rows={rows} {...description} className={cx(controlClassName(invalid), "h-auto py-2", className)} {...rest} />;
});
