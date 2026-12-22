import { useMemo } from "react";
import { MANAGEMENT_ROLES } from "../../shared/domain";
import { lastDays } from "../../shared/lib/period";
import { SummaryTiles } from "../analytics";
import { useAuth } from "../auth";
import { DashboardHero } from "./DashboardHero";
import { ExpiringCard } from "./ExpiringCard";
import { RunningOutCard } from "./RunningOutCard";

const TODAY_ONLY_DAYS = 1;

export function DashboardPage() {
  const { hasRole } = useAuth();
  const today = useMemo(() => lastDays(TODAY_ONLY_DAYS), []);

  return (
    <>
      <DashboardHero />
      {hasRole(MANAGEMENT_ROLES) && (
        <section aria-labelledby="today-title" className="flex flex-col gap-3">
          <h2 id="today-title" className="text-lg font-semibold text-ink-900">
            Сьогодні
          </h2>
          <SummaryTiles period={today} />
        </section>
      )}
      <ExpiringCard />
      <RunningOutCard />
    </>
  );
}
