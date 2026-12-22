import { memo, useMemo } from "react";
import { useRefreshingMutation } from "../../shared/api/useRefreshingMutation";
import { formatDate, formatMoney, formatQuantity } from "../../shared/lib/format";
import { Card, ConfirmButton, DataTable, MutationError, QueryView, TextLink } from "../../shared/ui";
import type { Column, RowTone } from "../../shared/ui";
import { EXPIRY_WARNING_DAYS, ExpiryBadge, useExpiringBatches } from "../products";
import type { ExpiringBatch } from "../products";
import { createWriteOff, EXPIRED_REASON } from "../stock";

interface BatchWriteOff {
  pendingBatchId: string | null;
  isPending: boolean;
  writeOff: (batch: ExpiringBatch) => void;
}

function writeOffBatch(batch: ExpiringBatch) {
  return createWriteOff({ reason: EXPIRED_REASON, items: [{ product_id: batch.product.id, quantity: batch.remaining_qty }] });
}

function batchTone(batch: ExpiringBatch): RowTone {
  return batch.is_expired ? "danger" : "warning";
}

const infoColumns: Column<ExpiringBatch>[] = [
  { key: "name", header: "Інгредієнт", render: (batch) => <TextLink to={`/products/${batch.product.id}`}>{batch.product.name}</TextLink> },
  { key: "remaining", header: "Залишок партії", align: "right", render: (batch) => formatQuantity(batch.remaining_qty, batch.product.unit) },
  { key: "expires", header: "Придатна до", render: (batch) => (batch.expires_at ? formatDate(batch.expires_at) : "-") },
  { key: "state", header: "Стан", render: (batch) => <ExpiryBadge batch={batch} /> },
  { key: "value", header: "Вартість", align: "right", render: (batch) => formatMoney(batch.value) },
];

function expiringColumns({ pendingBatchId, isPending, writeOff }: BatchWriteOff): Column<ExpiringBatch>[] {
  return [
    ...infoColumns,
    {
      key: "actions",
      header: <span className="sr-only">Дії</span>,
      render: (batch) =>
        batch.is_expired && (
          <ConfirmButton
            variant="secondary"
            size="sm"
            icon="writeOff"
            confirmLabel={`Списати ${formatQuantity(batch.remaining_qty, batch.product.unit)}`}
            loading={pendingBatchId === batch.id}
            disabledReason={isPending ? "Зачекайте, попереднє списання ще проводиться" : null}
            onConfirm={() => writeOff(batch)}
          >
            Списати
          </ConfirmButton>
        ),
    },
  ];
}

export const ExpiringCard = memo(function ExpiringCard() {
  const expiringQuery = useExpiringBatches();
  const { mutate, isPending, variables, error } = useRefreshingMutation(writeOffBatch);
  const pendingBatchId = isPending ? (variables?.id ?? null) : null;
  const columns = useMemo(() => expiringColumns({ pendingBatchId, isPending, writeOff: mutate }), [pendingBatchId, isPending, mutate]);

  return (
    <Card
      title="Терміни придатності"
      description={`Прострочені партії й ті, що спливають протягом ${EXPIRY_WARNING_DAYS} днів. Продаж бере спершу партію з найближчим терміном`}
      flush
    >
      <QueryView query={expiringQuery}>
        {(batches) => (
          <>
            {Boolean(error) && (
              <div className="p-4">
                <MutationError error={error} />
              </div>
            )}
            <DataTable
              caption="Партії з терміном, що спливає"
              columns={columns}
              rows={batches}
              getRowTone={batchTone}
              empty={`Усі партії придатні щонайменше ${EXPIRY_WARNING_DAYS} дні`}
            />
          </>
        )}
      </QueryView>
    </Card>
  );
});
