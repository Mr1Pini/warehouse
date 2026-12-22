import { memo } from "react";
import type { InputHTMLAttributes, Ref } from "react";
import { controlClassName } from "./controlClassName";
import { useControlDescription } from "./fieldDescription";

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  ref?: Ref<HTMLInputElement>;
}

export const TextInput = memo(function TextInput({ invalid, className, id, ...rest }: TextInputProps) {
  const description = useControlDescription(id, invalid);
  return <input id={id} {...description} className={controlClassName(invalid, className)} {...rest} />;
});
