import { useState } from "react";
import type { Sale } from "../../shared/domain";
import { formatDateTime, formatMoney, formatPercent, shortId } from "../../shared/lib/format";
import { lastDays, toPeriodParams } from "../../shared/lib/period";
import type { PeriodValue } from "../../shared/lib/period";
import { Card, DataTable, LinkButton, PageHeader, Pagination, PeriodFilter, QueryView, TextLink } from "../../shared/ui";
import type { Column } from "../../shared/ui";
import { useSales } from "./api";

const DEFAULT_PERIOD_DAYS = 7;

const columns: Column<Sale>[] = [
  {
    key: "id",
    header: "Чек",
    render: (sale) => <TextLink to={`/sales/${sale.id}`}>{shortId(sale.id)}</TextLink>,
  },
  { key: "date", header: "Час", render: (sale) => formatDateTime(sale.created_at) },
  { key: "user", header: "Бариста", render: (sale) => sale.user.full_name },
  {
    key: "items",
    header: "Напої",
    className: "max-w-sm whitespace-normal",
    render: (sale) => sale.items.map((item) => `${item.menu_item.name} × ${item.quantity}`).join(", "),
  },
  { key: "revenue", header: "Виручка", align: "right", render: (sale) => formatMoney(sale.revenue) },
  { key: "cost", header: "Собівартість", align: "right", render: (sale) => formatMoney(sale.cost) },
  { key: "food_cost", header: "Фудкост", align: "right", render: (sale) => formatPercent(sale.food_cost_percent) },
];

export function SalesPage() {
  const [period, setPeriod] = useState<PeriodValue>(() => lastDays(DEFAULT_PERIOD_DAYS));
  const [page, setPage] = useState(1);
  const salesQuery = useSales({ ...toPeriodParams(period), page });

  return (
    <>
      <PageHeader
        title="Історія продажів"
        description="Кожен чек зберігає ціну і собівартість на момент продажу"
        actions={
          <LinkButton to="/sales/new" icon="plus">
            Новий продаж
          </LinkButton>
        }
      />
      <Card flush>
        <div className="border-b border-ink-100 p-4">
          <PeriodFilter
            value={period}
            onChange={(value) => {
              setPeriod(value);
              setPage(1);
            }}
          />
        </div>
        <QueryView query={salesQuery}>
          {(result) => (
            <>
              <DataTable caption="Продажі" columns={columns} rows={result.items} empty="За цей період продажів не було" />
              <Pagination page={result.page} totalPages={result.total_pages} total={result.total} onChange={setPage} />
            </>
          )}
        </QueryView>
      </Card>
    </>
  );
}
