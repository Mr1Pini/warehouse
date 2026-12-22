import { memo } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "../lib/cx";

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  flush?: boolean;
}

export const Card = memo(function Card({ title, description, actions, flush, className, children, ...rest }: CardProps) {
  const hasHeader = title || actions;
  return (
    <section className={cx("flex min-w-0 flex-col overflow-hidden rounded-cup border border-ink-200 bg-white shadow-card", className)} {...rest}>
      {hasHeader && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-ink-100 px-4 py-4 sm:px-6">
          <div className="min-w-0">
            {title && <h2 className="text-base font-semibold text-ink-900">{title}</h2>}
            {description && <p className="mt-0.5 max-w-prose text-sm text-ink-500">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cx("min-w-0 flex-1", !flush && "p-4 sm:p-6")}>{children}</div>
    </section>
  );
});
