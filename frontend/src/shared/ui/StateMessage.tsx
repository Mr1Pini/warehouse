import { memo } from "react";
import type { ReactNode } from "react";
import { Button } from "./Button";

export type StateMessageKind = "loading" | "error" | "empty";

export interface StateMessageProps {
  kind: StateMessageKind;
  title?: string;
  children?: ReactNode;
  onRetry?: () => void;
  isPageTitle?: boolean;
}

const defaultTitles: Record<StateMessageKind, string> = {
  loading: "Завантаження...",
  error: "Не вдалося завантажити дані",
  empty: "Тут поки порожньо",
};

const liveRoles: Record<StateMessageKind, "alert" | "status"> = {
  loading: "status",
  error: "alert",
  empty: "status",
};

export const StateMessage = memo(function StateMessage({ kind, title, children, onRetry, isPageTitle = false }: StateMessageProps) {
  const Title = isPageTitle ? "h1" : "p";
  return (
    <div role={liveRoles[kind]} className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      {kind === "loading" && (
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-ink-200 border-t-tiger motion-reduce:animate-none" aria-hidden="true" />
      )}
      <Title className={kind === "error" ? "font-medium text-status-danger" : "font-medium text-ink-700"}>{title ?? defaultTitles[kind]}</Title>
      {children && <div className="max-w-md text-sm text-ink-500">{children}</div>}
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Спробувати ще раз
        </Button>
      )}
    </div>
  );
});
