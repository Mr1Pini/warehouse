import { memo } from "react";
import { useNavigate } from "react-router-dom";
import { useRefreshingMutation } from "../../shared/api/useRefreshingMutation";
import { StockStatusBadge } from "../../shared/domain";
import { formatMoney, formatQuantity } from "../../shared/lib/format";
import { Badge, Button, Card, DataTable, MutationError, QueryView } from "../../shared/ui";
import type { Column } from "../../shared/ui";
import { generateOrders, useSuggestions } from "./api";
import type { OrderSuggestionItem } from "./api";

const columns: Column<OrderSuggestionItem>[] = [
  {
    key: "name",
    header: "Інгредієнт",
    render: (item) => (
      <span className="flex items-center gap-2">
        {item.name}
        {item.already_ordered && <Badge tone="info">уже в замовленні</Badge>}
      </span>
    ),
  },
  { key: "status", header: "Стан", render: (item) => <StockStatusBadge status={item.status} /> },
  { key: "quantity", header: "Залишок", align: "right", render: (item) => formatQuantity(item.quantity, item.unit) },
  { key: "par", header: "Норма", align: "right", render: (item) => formatQuantity(item.par_level, item.unit) },
  { key: "suggested", header: "Дозамовити", align: "right", render: (item) => <strong>{formatQuantity(item.suggested_quantity, item.unit)}</strong> },
  { key: "total", header: "Сума", align: "right", render: (item) => formatMoney(item.total) },
];

function suggestionKey(item: OrderSuggestionItem): string {
  return item.product_id;
}

export interface SuggestionsCardProps {
  canGenerate: boolean;
}

export const SuggestionsCard = memo(function SuggestionsCard({ canGenerate }: SuggestionsCardProps) {
  const navigate = useNavigate();
  const suggestionsQuery = useSuggestions();
  const mutation = useRefreshingMutation(generateOrders);

  const generate = (supplierIds?: string[]) => {
    mutation.mutate(supplierIds, {
      onSuccess: (orders) => {
        if (orders.length === 1) {
          navigate(`/orders/${orders[0].id}`);
        }
      },
    });
  };

  return (
    <Card
      title="Що дозамовити"
      description="Інгредієнти нижче норми запасу. Кількість рахується до норми, штучні товари округлюються вгору"
      actions={
        canGenerate && (
          <Button icon="orders" loading={mutation.isPending && mutation.variables === undefined} onClick={() => generate()}>
            Сформувати всі чернетки
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-4">
        <MutationError error={mutation.error} />
        <QueryView query={suggestionsQuery}>
          {(groups) =>
            groups.length === 0 ? (
              <p className="text-sm text-ink-500">Усі інгредієнти в нормі, дозамовляти нічого не потрібно</p>
            ) : (
              <div className="flex flex-col gap-4">
                {groups.map((group) => {
                  const supplierId = group.supplier?.id;
                  const newItems = group.items.filter((item) => !item.already_ordered).length;
                  return (
                    <section key={supplierId ?? "none"} className="overflow-hidden rounded-2xl border border-ink-200">
                      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 px-4 py-3">
                        <div>
                          <h3 className="font-semibold">{group.supplier?.name ?? "Без постачальника"}</h3>
                          <p className="text-xs text-ink-500">
                            {newItems > 0
                              ? `Ще не замовлено: ${newItems} поз. на ${formatMoney(group.total_amount)}`
                              : `Усі ${group.items.length} поз. уже в замовленнях`}
                          </p>
                        </div>
                        {canGenerate && supplierId && (
                          <Button
                            variant="secondary"
                            size="sm"
                            loading={mutation.isPending && mutation.variables?.[0] === supplierId}
                            disabledReason={newItems > 0 ? null : "Усе вже замовлено"}
                            onClick={() => generate([supplierId])}
                          >
                            Сформувати чернетку
                          </Button>
                        )}
                        {!supplierId && <p className="text-xs text-ink-500">Призначте постачальника інгредієнтам, щоб замовити їх</p>}
                      </header>
                      <DataTable caption={`Дозамовлення: ${group.supplier?.name ?? "без постачальника"}`} columns={columns} rows={group.items} getRowKey={suggestionKey} empty="-" />
                    </section>
                  );
                })}
              </div>
            )
          }
        </QueryView>
      </div>
    </Card>
  );
});
