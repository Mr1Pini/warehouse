import { memo } from "react";
import type { Ref, SelectHTMLAttributes } from "react";
import { controlClassName } from "./controlClassName";
import { useControlDescription } from "./fieldDescription";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectInputProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options: SelectOption[];
  placeholder?: string;
  invalid?: boolean;
  ref?: Ref<HTMLSelectElement>;
}

export const SelectInput = memo(function SelectInput({ options, placeholder, invalid, className, id, ...rest }: SelectInputProps) {
  const description = useControlDescription(id, invalid);
  return (
    <select id={id} {...description} className={controlClassName(invalid, className)} {...rest}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
});
