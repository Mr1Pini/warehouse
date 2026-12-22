import { useParams } from "react-router-dom";
import type { SaleItem } from "../../shared/domain";
import { formatDateTime, formatMoney, formatPercent, joinMeta, shortId } from "../../shared/lib/format";
import { Card, DataTable, LinkButton, PageHeader, QueryView, StatTile } from "../../shared/ui";
import type { Column } from "../../shared/ui";
import { useSale } from "./api";

const columns: Column<SaleItem>[] = [
  { key: "name", header: "Напій", render: (item) => item.menu_item.name },
  { key: "category", header: "Категорія", render: (item) => item.menu_item.category },
  { key: "quantity", header: "Порцій", align: "right", render: (item) => item.quantity },
  { key: "price", header: "Ціна", align: "right", render: (item) => formatMoney(item.price) },
  { key: "unit_cost", header: "Собівартість порції", align: "right", render: (item) => formatMoney(item.unit_cost) },
  { key: "total", header: "Сума", align: "right", render: (item) => formatMoney(item.price * item.quantity) },
];

const backTo = { to: "/sales", label: "До історії продажів" };

export function SaleDetailPage() {
  const { id } = useParams();
  const saleQuery = useSale(id);

  return (
    <QueryView query={saleQuery}>
      {(sale) => (
        <>
          <PageHeader
            title={`Чек ${shortId(sale.id)}`}
            description={joinMeta(formatDateTime(sale.created_at), sale.user.full_name, sale.note)}
            backTo={backTo}
            actions={
              <LinkButton to={`/transactions/${sale.transaction_id}`} variant="secondary" icon="journal">
                Документ списання
              </LinkButton>
            }
          />
          <div className="grid gap-4 sm:grid-cols-4">
            <StatTile label="Порцій" value={sale.portions} />
            <StatTile label="Виручка" value={formatMoney(sale.revenue)} />
            <StatTile label="Собівартість" value={formatMoney(sale.cost)} />
            <StatTile label="Фудкост" value={formatPercent(sale.food_cost_percent)} />
          </div>
          <Card title="Напої" flush>
            <DataTable caption="Напої в чеку" columns={columns} rows={sale.items} empty="Чек порожній" />
          </Card>
        </>
      )}
    </QueryView>
  );
}
