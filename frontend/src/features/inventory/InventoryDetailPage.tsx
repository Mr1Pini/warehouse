import { useState } from "react";
import { useParams } from "react-router-dom";
import type { InventoryCount } from "../../shared/domain";
import { formatDateTime, formatMoney, formatQuantity, formatSignedQuantity, joinMeta, shortId } from "../../shared/lib/format";
import { Card, DataTable, LinkButton, PageHeader, QueryView, SegmentedControl, StatTile } from "../../shared/ui";
import type { Column, RowTone } from "../../shared/ui";
import { DocumentExport } from "../reports";
import { useInventorySession } from "./api";

type CountFilter = "MISMATCHES" | "ALL";

const backTo = { to: "/inventory", label: "До інвентаризацій" };

function countTone(count: InventoryCount): RowTone | undefined {
  return count.difference < 0 ? "danger" : undefined;
}

const filterOptions: { value: CountFilter; label: string }[] = [
  { value: "MISMATCHES", label: "Лише розбіжності" },
  { value: "ALL", label: "Усі позиції" },
];

const columns: Column<InventoryCount>[] = [
  { key: "product", header: "Інгредієнт", render: (count) => count.product.name },
  { key: "category", header: "Категорія", render: (count) => count.product.category },
  { key: "expected", header: "За обліком", align: "right", render: (count) => formatQuantity(count.expected_qty, count.product.unit) },
  { key: "actual", header: "Фактично", align: "right", render: (count) => formatQuantity(count.actual_qty, count.product.unit) },
  {
    key: "difference",
    header: "Різниця",
    align: "right",
    render: (count) =>
      count.difference === 0 ? "-" : (
        <span className={count.difference < 0 ? "font-medium text-status-danger" : "font-medium text-status-ok"}>
          {formatSignedQuantity(count.difference, count.product.unit)}
        </span>
      ),
  },
  { key: "value", header: "Сума", align: "right", render: (count) => formatMoney(count.difference_value) },
];

export function InventoryDetailPage() {
  const { id } = useParams();
  const sessionQuery = useInventorySession(id);
  const [filter, setFilter] = useState<CountFilter>("MISMATCHES");

  return (
    <QueryView query={sessionQuery}>
      {(session) => {
        const rows = filter === "ALL" ? session.counts : session.counts.filter((count) => count.difference !== 0);
        return (
          <>
            <PageHeader
              title={`Інвентаризація ${shortId(session.id)}`}
              description={joinMeta(formatDateTime(session.created_at), session.user.full_name, session.note)}
              backTo={backTo}
              actions={
                <>
                  {session.transaction && (
                    <LinkButton to={`/transactions/${session.transaction.id}`} variant="secondary" icon="journal">
                      Документ коригування
                    </LinkButton>
                  )}
                  <DocumentExport kind="inventory" id={session.id} />
                </>
              }
            />
            <div className="grid gap-4 sm:grid-cols-4">
              <StatTile label="Перераховано позицій" value={session.positions} />
              <StatTile label="Розбіжностей" value={session.mismatches} tone={session.mismatches > 0 ? "warning" : "success"} />
              <StatTile label="Нестача" value={formatMoney(session.shortage_value)} tone={session.shortage_value > 0 ? "danger" : "default"} />
              <StatTile label="Надлишок" value={formatMoney(session.surplus_value)} />
            </div>
            <Card title="Результати" actions={<SegmentedControl label="Показати" options={filterOptions} value={filter} onChange={setFilter} />} flush>
              <DataTable
                caption="Результати інвентаризації"
                columns={columns}
                rows={rows}
                getRowTone={countTone}
                empty="Розбіжностей немає, облік збігся з фактом"
              />
            </Card>
          </>
        );
      }}
    </QueryView>
  );
}
