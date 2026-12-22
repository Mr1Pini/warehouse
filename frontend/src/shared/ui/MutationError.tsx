import { memo } from "react";
import { getErrorMessage } from "../api/http";
import { Alert } from "./Alert";
import { ErrorText } from "./ErrorText";

export interface MutationErrorProps {
  error: unknown;
  fallback?: string;
  compact?: boolean;
}

export const MutationError = memo(function MutationError({ error, fallback, compact = false }: MutationErrorProps) {
  if (!error) {
    return null;
  }
  const message = getErrorMessage(error, fallback);
  return compact ? <ErrorText>{message}</ErrorText> : <Alert tone="danger">{message}</Alert>;
});
