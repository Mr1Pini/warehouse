import { createContext, useContext } from "react";

export interface FieldDescription {
  describedBy?: string;
  required?: boolean;
}

export const FieldDescriptionContext = createContext<FieldDescription | null>(null);

export const fieldErrorId = (controlId: string) => `${controlId}-error`;

export const fieldHintId = (controlId: string) => `${controlId}-hint`;

export function useControlDescription(id: string | undefined, invalid: boolean | undefined) {
  const field = useContext(FieldDescriptionContext);
  const ownError = invalid && id ? fieldErrorId(id) : undefined;
  return {
    "aria-invalid": invalid || undefined,
    "aria-describedby": field?.describedBy ?? ownError,
    "aria-required": field?.required || undefined,
  };
}
