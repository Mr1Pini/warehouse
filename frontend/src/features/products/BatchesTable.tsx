import { memo, useMemo } from "react";
import type { StockBatch, Unit } from "../../shared/domain";
import { formatDate, formatQuantity } from "../../shared/lib/format";
import { DataTable } from "../../shared/ui";
import type { Column, RowTone } from "../../shared/ui";
import { ExpiryBadge } from "./ExpiryBadge";

export interface BatchesTableProps {
  batches: StockBatch[];
  unit: Unit;
}

function batchColumns(unit: Unit): Column<StockBatch>[] {
  return [
    { key: "received", header: "Надійшла", render: (batch) => formatDate(batch.received_at) },
    { key: "remaining", header: "Залишок партії", align: "right", render: (batch) => `${formatQuantity(batch.remaining_qty, unit)} з ${formatQuantity(batch.initial_qty, unit)}` },
    { key: "expires", header: "Придатна до", render: (batch) => (batch.expires_at ? formatDate(batch.expires_at) : "-") },
    { key: "state", header: "Стан", render: (batch) => <ExpiryBadge batch={batch} /> },
  ];
}

function batchTone(batch: StockBatch): RowTone | undefined {
  return batch.is_expired ? "danger" : undefined;
}

export const BatchesTable = memo(function BatchesTable({ batches, unit }: BatchesTableProps) {
  const columns = useMemo(() => batchColumns(unit), [unit]);
  return <DataTable caption="Партії на складі" columns={columns} rows={batches} getRowTone={batchTone} empty="Залишку немає" />;
});
