import { useState } from "react";
import type { InventorySession } from "../../shared/domain";
import { formatDateTime, formatMoney, shortId } from "../../shared/lib/format";
import { Card, DataTable, LinkButton, PageHeader, Pagination, QueryView, TextLink } from "../../shared/ui";
import type { Column } from "../../shared/ui";
import { useInventorySessions } from "./api";

const columns: Column<InventorySession>[] = [
  {
    key: "id",
    header: "Інвентаризація",
    render: (session) => <TextLink to={`/inventory/${session.id}`}>{shortId(session.id)}</TextLink>,
  },
  { key: "date", header: "Дата", render: (session) => formatDateTime(session.created_at) },
  { key: "user", header: "Провів", render: (session) => session.user.full_name },
  { key: "positions", header: "Позицій", align: "right", render: (session) => session.positions },
  { key: "mismatches", header: "Розбіжностей", align: "right", render: (session) => session.mismatches },
  {
    key: "shortage",
    header: "Нестача",
    align: "right",
    render: (session) => <span className={session.shortage_value > 0 ? "text-status-danger" : undefined}>{formatMoney(session.shortage_value)}</span>,
  },
  { key: "surplus", header: "Надлишок", align: "right", render: (session) => formatMoney(session.surplus_value) },
];

export function InventoryPage() {
  const [page, setPage] = useState(1);
  const sessionsQuery = useInventorySessions(page);

  return (
    <>
      <PageHeader
        title="Інвентаризація"
        description="Регулярний перерахунок показує реальні втрати, яких не видно в продажах і списаннях"
        actions={
          <LinkButton to="/inventory/new" icon="plus">
            Почати інвентаризацію
          </LinkButton>
        }
      />
      <Card flush>
        <QueryView query={sessionsQuery}>
          {(result) => (
            <>
              <DataTable caption="Інвентаризації" columns={columns} rows={result.items} empty="Інвентаризацій ще не було" />
              <Pagination page={result.page} totalPages={result.total_pages} total={result.total} onChange={setPage} />
            </>
          )}
        </QueryView>
      </Card>
    </>
  );
}
