import { memo } from "react";
import { roleLabels } from "../../shared/domain";
import { formatWeekdayDate } from "../../shared/lib/format";
import { LinkButton } from "../../shared/ui";
import { useAuth } from "../auth";

export const DashboardHero = memo(function DashboardHero() {
  const { user } = useAuth();
  const firstName = user?.full_name.split(" ")[0] ?? "";

  return (
    <section aria-labelledby="dashboard-title" className="relative isolate overflow-hidden rounded-cup bg-tapioca text-sidebar-text shadow-lift">
      <div
        aria-hidden="true"
        className="bg-tiger-stripes absolute inset-y-0 right-0 -z-10 hidden w-3/5 [mask-image:linear-gradient(to_right,transparent,black_45%)] motion-safe:animate-pour sm:block"
      />
      <div className="flex flex-col gap-8 p-6 sm:p-8 lg:p-10">
        <div className="flex flex-col gap-2">
          <p className="text-sm text-sidebar-muted">
            {formatWeekdayDate(new Date())}
            {user && `, ${roleLabels[user.role].toLocaleLowerCase("uk")}`}
          </p>
          <h1 id="dashboard-title" className="font-display text-3xl leading-tight tracking-tight sm:text-4xl">
            Вітаємо, {firstName}
          </h1>
        </div>
        <nav aria-label="Швидкі дії" className="flex flex-wrap gap-3">
          <LinkButton to="/sales/new" variant="brand" icon="sales">
            Новий продаж
          </LinkButton>
          <LinkButton to="/incoming" variant="inverse" icon="incoming">
            Прихід
          </LinkButton>
          <LinkButton to="/write-off" variant="inverse" icon="writeOff">
            Списання
          </LinkButton>
          <LinkButton to="/inventory/new" variant="inverse" icon="inventory">
            Інвентаризація
          </LinkButton>
        </nav>
      </div>
    </section>
  );
});
