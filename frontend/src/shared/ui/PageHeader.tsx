import { memo } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Icon } from "./Icon";

export interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  backTo?: { to: string; label: string };
}

export const PageHeader = memo(function PageHeader({ title, description, actions, backTo }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-3">
      {backTo && (
        <Link to={backTo.to} className="inline-flex w-fit items-center gap-1 text-sm text-ink-600 hover:text-accent">
          <Icon name="arrowLeft" size={16} />
          {backTo.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl leading-tight tracking-tight text-ink-900 sm:text-3xl">{title}</h1>
          {description && <p className="mt-2 max-w-prose text-sm text-ink-500">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
});
