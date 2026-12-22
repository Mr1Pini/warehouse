import { useMemo, useState } from "react";
import { formatDayMonth, formatMoney, formatNumber, formatPercent, formatQuantity } from "../../shared/lib/format";
import { dayRangeOptions, lastDays } from "../../shared/lib/period";
import type { DayRange } from "../../shared/lib/period";
import { STALE_AFTER_DAYS } from "../../shared/domain";
import { Badge, Card, ColumnChart, DataTable, PageHeader, QueryView, SegmentedControl } from "../../shared/ui";
import type { Column } from "../../shared/ui";
import { foodCostTone } from "../menu";
import { RatingValue } from "../suppliers";
import { useLosses, usePurchasesTrend, useSalesTrend, useStaleProducts, useSuppliersRating, useTopDrinks } from "./api";
import type { GroupBy, StaleItem, SupplierRating, TopDrink } from "./api";
import { BarList } from "./BarList";
import { SummaryTiles } from "./SummaryTiles";

const DEFAULT_RANGE: DayRange = "30";
const WEEKLY_FROM_DAYS = 60;
const TOP_LOSS_PRODUCTS = 6;

const groupDescriptions: Record<GroupBy, string> = { day: "По днях", week: "По тижнях" };

function pointLabel(period: string, groupBy: GroupBy): string {
  const label = formatDayMonth(period);
  return groupBy === "week" ? `тиж. ${label}` : label;
}

const topDrinkColumns: Column<TopDrink>[] = [
  { key: "name", header: "Напій", render: (drink) => drink.name },
  { key: "portions", header: "Порцій", align: "right", render: (drink) => formatNumber(drink.portions) },
  { key: "revenue", header: "Виручка", align: "right", render: (drink) => formatMoney(drink.revenue) },
  { key: "profit", header: "Прибуток", align: "right", render: (drink) => formatMoney(drink.profit) },
  { key: "food_cost", header: "Фудкост", render: (drink) => <Badge tone={foodCostTone(drink.food_cost_percent)}>{formatPercent(drink.food_cost_percent)}</Badge> },
];

const staleColumns: Column<StaleItem>[] = [
  { key: "name", header: "Інгредієнт", render: (item) => item.name },
  { key: "quantity", header: "Залишок", align: "right", render: (item) => formatQuantity(item.quantity, item.unit) },
  { key: "value", header: "Заморожено", align: "right", render: (item) => formatMoney(item.stock_value) },
  {
    key: "last_used",
    header: "Остання витрата",
    align: "right",
    render: (item) => (item.days_without_use === null ? "ніколи" : `${item.days_without_use} дн.`),
  },
];

const ratingColumns: Column<SupplierRating>[] = [
  { key: "name", header: "Постачальник", render: (supplier) => supplier.name },
  { key: "deliveries", header: "Поставок", align: "right", render: (supplier) => supplier.deliveries },
  { key: "rating", header: "Рейтинг", render: (supplier) => <RatingValue rating={supplier.rating} /> },
];

export function AnalyticsPage() {
  const [range, setRange] = useState<DayRange>(DEFAULT_RANGE);
  const period = useMemo(() => lastDays(Number(range)), [range]);
  const groupBy: GroupBy = Number(range) >= WEEKLY_FROM_DAYS ? "week" : "day";

  const salesTrendQuery = useSalesTrend(period, groupBy);
  const purchasesTrendQuery = usePurchasesTrend(period, groupBy);
  const topDrinksQuery = useTopDrinks(period);
  const lossesQuery = useLosses(period);
  const staleQuery = useStaleProducts();
  const ratingQuery = useSuppliersRating();

  return (
    <>
      <PageHeader
        title="Аналітика"
        description="Виручка, фудкост, закупівлі та втрати за період"
        actions={<SegmentedControl label="Період" options={dayRangeOptions} value={range} onChange={setRange} />}
      />
      <SummaryTiles period={period} />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Виручка" description={groupDescriptions[groupBy]}>
          <QueryView query={salesTrendQuery}>
            {(trend) => (
              <ColumnChart
                title="Виручка за період"
                formatValue={formatMoney}
                points={trend.points.map((point) => ({
                  key: point.period,
                  label: pointLabel(point.period, groupBy),
                  value: point.revenue,
                  details: [`собівартість ${formatMoney(point.cost)}`, `${point.portions} порц.`],
                }))}
              />
            )}
          </QueryView>
        </Card>
        <Card title="Закупівлі" description="Сума прийнятих поставок">
          <QueryView query={purchasesTrendQuery}>
            {(trend) => (
              <ColumnChart
                title="Закупівлі за період"
                formatValue={formatMoney}
                points={trend.points.map((point) => ({
                  key: point.period,
                  label: pointLabel(point.period, groupBy),
                  value: point.amount,
                  details: [],
                }))}
              />
            )}
          </QueryView>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Топ напоїв" description="За виручкою" flush>
          <QueryView query={topDrinksQuery}>
            {(drinks) => <DataTable caption="Топ напоїв" columns={topDrinkColumns} rows={drinks} empty="Продажів за період немає" />}
          </QueryView>
        </Card>
        <Card title="Втрати" description="Списання та нестачі за інвентаризаціями">
          <QueryView query={lossesQuery}>
            {(losses) => (
              <div className="flex flex-col gap-6">
                <BarList
                  empty="Втрат за період немає"
                  formatValue={formatMoney}
                  items={losses.by_reason.map((entry) => ({ key: entry.reason, label: entry.reason, value: entry.value }))}
                />
                {losses.by_product.length > 0 && (
                  <div className="flex flex-col gap-3">
                    <h3 className="text-sm font-semibold text-ink-700">Найбільше втрат</h3>
                    <BarList
                      empty="-"
                      formatValue={formatMoney}
                      items={losses.by_product.slice(0, TOP_LOSS_PRODUCTS).map((product) => ({
                        key: product.id,
                        label: product.name,
                        caption: formatQuantity(product.quantity, product.unit),
                        value: product.value,
                      }))}
                    />
                  </div>
                )}
              </div>
            )}
          </QueryView>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Неліквід" description={`Інгредієнти без витрати понад ${STALE_AFTER_DAYS} днів: гроші, заморожені на полиці`} flush>
          <QueryView query={staleQuery}>
            {(stale) => <DataTable caption="Неліквід" columns={staleColumns} rows={stale.items} empty="Усі інгредієнти в обороті" />}
          </QueryView>
        </Card>
        <Card title="Надійність постачальників" description="Частка отриманого від замовленого" flush>
          <QueryView query={ratingQuery}>
            {(suppliers) => <DataTable caption="Рейтинг постачальників" columns={ratingColumns} rows={suppliers} empty="Постачальників немає" />}
          </QueryView>
        </Card>
      </div>
    </>
  );
}
