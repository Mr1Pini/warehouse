import { useState } from "react";
import { ALL_OPTION, labelOptions, MANAGEMENT_ROLES, OrderStatusBadge, orderStatusLabels, withoutAll } from "../../shared/domain";
import type { OrderStatus, PurchaseOrder, WithAll } from "../../shared/domain";
import { formatDateTime, formatMoney } from "../../shared/lib/format";
import { Card, DataTable, PageHeader, Pagination, QueryView, SegmentedControl, TextLink } from "../../shared/ui";
import type { Column } from "../../shared/ui";
import { useAuth } from "../auth";
import { useOrders } from "./api";
import { SuggestionsCard } from "./SuggestionsCard";

const statusOptions = labelOptions(orderStatusLabels, { all: "Усі" });

const columns: Column<PurchaseOrder>[] = [
  {
    key: "number",
    header: "Номер",
    render: (order) => <TextLink to={`/orders/${order.id}`}>{order.number}</TextLink>,
  },
  { key: "date", header: "Створено", render: (order) => formatDateTime(order.created_at) },
  { key: "supplier", header: "Постачальник", render: (order) => order.supplier.name },
  { key: "status", header: "Статус", render: (order) => <OrderStatusBadge status={order.status} /> },
  { key: "items", header: "Позицій", align: "right", render: (order) => order.items.length },
  { key: "total", header: "Сума", align: "right", render: (order) => formatMoney(order.total_amount) },
];

export function OrdersPage() {
  const { hasRole } = useAuth();
  const [status, setStatus] = useState<WithAll<OrderStatus>>(ALL_OPTION);
  const [page, setPage] = useState(1);
  const ordersQuery = useOrders({ status: withoutAll(status), page });

  return (
    <>
      <PageHeader title="Замовлення постачальникам" description="Чернетка → надіслано → отримано. Поставку за надісланим замовленням приймає будь-який працівник" />
      <SuggestionsCard canGenerate={hasRole(MANAGEMENT_ROLES)} />
      <Card title="Замовлення" flush>
        <div className="border-b border-ink-100 p-4">
          <SegmentedControl
            label="Статус"
            options={statusOptions}
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
        </div>
        <QueryView query={ordersQuery}>
          {(result) => (
            <>
              <DataTable caption="Замовлення" columns={columns} rows={result.items} empty="Замовлень немає" />
              <Pagination page={result.page} totalPages={result.total_pages} total={result.total} onChange={setPage} />
            </>
          )}
        </QueryView>
      </Card>
    </>
  );
}
