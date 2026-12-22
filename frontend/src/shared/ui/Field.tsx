import { memo, useMemo } from "react";
import type { ReactNode } from "react";
import { cx } from "../lib/cx";
import { ErrorText } from "./ErrorText";
import { FieldDescriptionContext, fieldErrorId, fieldHintId } from "./fieldDescription";

export interface FieldProps {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

export const Field = memo(function Field({ label, htmlFor, error, hint, required, className, children }: FieldProps) {
  const errorId = fieldErrorId(htmlFor);
  const hintId = fieldHintId(htmlFor);
  const hasHint = Boolean(hint);
  const visibleHintId = hasHint ? hintId : undefined;
  const describedBy = error ? errorId : visibleHintId;
  const description = useMemo(() => ({ describedBy, required }), [describedBy, required]);

  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium text-ink-700">
        {label}
        {required && <span aria-hidden="true" className="text-status-danger"> *</span>}
      </label>
      <FieldDescriptionContext.Provider value={description}>{children}</FieldDescriptionContext.Provider>
      {error ? (
        <ErrorText id={errorId}>{error}</ErrorText>
      ) : (
        hasHint && (
          <p id={hintId} className="text-xs text-ink-500">
            {hint}
          </p>
        )
      )}
    </div>
  );
});
