import { memo } from "react";
import { FORECAST_USAGE_DAYS, StockStatusBadge, isUrgent } from "../../shared/domain";
import { formatDate, formatNumber, formatQuantity } from "../../shared/lib/format";
import { Card, DataTable, LinkButton, QueryView } from "../../shared/ui";
import type { Column, RowTone } from "../../shared/ui";
import { useStockForecast } from "../analytics";
import type { ForecastItem } from "../analytics";

const HORIZON_DAYS = 7;

const columns: Column<ForecastItem>[] = [
  { key: "name", header: "Інгредієнт", render: (item) => item.name },
  { key: "quantity", header: "Залишок", align: "right", render: (item) => formatQuantity(item.quantity, item.unit) },
  { key: "usage", header: "Витрата за день", align: "right", render: (item) => formatQuantity(item.daily_usage, item.unit) },
  {
    key: "days_left",
    header: "Вистачить",
    align: "right",
    render: (item) =>
      item.days_left === null ? (
        "-"
      ) : (
        <span className={isUrgent(item.days_left) ? "font-semibold text-status-danger" : undefined}>
          {formatNumber(item.days_left)} дн.{item.runs_out_on && <span className="block text-xs font-normal text-ink-500">до {formatDate(item.runs_out_on)}</span>}
        </span>
      ),
  },
  { key: "status", header: "Стан", render: (item) => <StockStatusBadge status={item.status} /> },
];

function needsAttention(item: ForecastItem): boolean {
  return item.status === "DEFICIT" || (item.days_left !== null && item.days_left <= HORIZON_DAYS);
}

function byUrgency(a: ForecastItem, b: ForecastItem): number {
  return (a.days_left ?? Number.POSITIVE_INFINITY) - (b.days_left ?? Number.POSITIVE_INFINITY);
}

function forecastTone(item: ForecastItem): RowTone | undefined {
  return item.status === "DEFICIT" ? "danger" : undefined;
}

export const RunningOutCard = memo(function RunningOutCard() {
  const forecastQuery = useStockForecast();

  return (
    <Card
      title="Закінчується найближчим часом"
      description={`Прогноз за середньою витратою останніх ${FORECAST_USAGE_DAYS} днів, горизонт ${HORIZON_DAYS} днів`}
      actions={
        <LinkButton to="/orders" variant="secondary" size="sm" icon="orders">
          Дозамовлення
        </LinkButton>
      }
      flush
    >
      <QueryView query={forecastQuery}>
        {(forecast) => (
          <DataTable
            caption="Прогноз закінчення запасів"
            columns={columns}
            rows={forecast.items.filter(needsAttention).sort(byUrgency)}
            getRowTone={forecastTone}
            empty="Запасів вистачає щонайменше на тиждень"
          />
        )}
      </QueryView>
    </Card>
  );
});
