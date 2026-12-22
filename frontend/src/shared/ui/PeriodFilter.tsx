import { memo, useId } from "react";
import type { PeriodValue } from "../lib/period";
import { TextInput } from "./TextInput";

export interface PeriodFilterProps {
  value: PeriodValue;
  onChange: (value: PeriodValue) => void;
}

export const PeriodFilter = memo(function PeriodFilter({ value, onChange }: PeriodFilterProps) {
  const fromId = useId();
  const toId = useId();
  return (
    <fieldset className="flex flex-wrap items-center gap-2">
      <legend className="sr-only">Період</legend>
      <label htmlFor={fromId} className="text-sm text-ink-600">
        з
      </label>
      <TextInput
        id={fromId}
        type="date"
        value={value.from}
        max={value.to || undefined}
        onChange={(event) => onChange({ ...value, from: event.target.value })}
        className="w-auto"
      />
      <label htmlFor={toId} className="text-sm text-ink-600">
        по
      </label>
      <TextInput
        id={toId}
        type="date"
        value={value.to}
        min={value.from || undefined}
        onChange={(event) => onChange({ ...value, to: event.target.value })}
        className="w-auto"
      />
    </fieldset>
  );
});
