import { memo } from "react";
import { useRefreshingMutation } from "../../shared/api/useRefreshingMutation";
import type { PurchaseOrder } from "../../shared/domain";
import { ConfirmButton, MutationError } from "../../shared/ui";
import { cancelOrder } from "./api";

export interface SentOrderActionsProps {
  order: PurchaseOrder;
}

export const SentOrderActions = memo(function SentOrderActions({ order }: SentOrderActionsProps) {
  const cancelling = useRefreshingMutation(() => cancelOrder(order.id));
  return (
    <div className="flex flex-col items-start gap-2">
      <ConfirmButton variant="ghost" confirmLabel="Так, скасувати" loading={cancelling.isPending} onConfirm={() => cancelling.mutate(undefined)}>
        Скасувати замовлення
      </ConfirmButton>
      <MutationError error={cancelling.error} />
    </div>
  );
});
