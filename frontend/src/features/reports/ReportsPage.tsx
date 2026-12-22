import { useCallback, useState } from "react";
import type { ExportFormat } from "../../shared/api/download";
import { lastDays, toPeriodParams } from "../../shared/lib/period";
import type { PeriodValue } from "../../shared/lib/period";
import { Card, PageHeader, PeriodFilter } from "../../shared/ui";
import { useAuth } from "../auth";
import { downloadReport } from "./api";
import { ExportButtons } from "./ExportButtons";
import { PersonnelReportCard } from "./PersonnelReportCard";

const DEFAULT_PERIOD_DAYS = 30;

export function ReportsPage() {
  const { hasRole } = useAuth();
  const [period, setPeriod] = useState<PeriodValue>(() => lastDays(DEFAULT_PERIOD_DAYS));

  const exportStock = useCallback((format: ExportFormat) => downloadReport("stock", format), []);
  const exportDeficit = useCallback((format: ExportFormat) => downloadReport("deficit", format), []);
  const exportSales = useCallback((format: ExportFormat) => downloadReport("sales", format, toPeriodParams(period)), [period]);

  return (
    <>
      <PageHeader title="Звіти" description="PDF для друку і підпису, Excel для подальшої обробки. Документи окремих операцій експортуються з їхніх сторінок" />
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Залишки складу" description="Активні інгредієнти: кількість, вартість, стан запасу">
          <ExportButtons onExport={exportStock} size="md" />
        </Card>
        <Card title="Позиції нижче норми" description="Що закінчується і скільки дозамовити до норми запасу">
          <ExportButtons onExport={exportDeficit} size="md" />
        </Card>
      </div>
      <Card title="Звіти за період">
        <PeriodFilter value={period} onChange={setPeriod} />
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Продажі та фудкост" description="Напої, динаміка по днях і витрата інгредієнтів">
          <ExportButtons onExport={exportSales} size="md" />
        </Card>
        {hasRole(["ADMIN"]) && <PersonnelReportCard period={period} />}
      </div>
    </>
  );
}
