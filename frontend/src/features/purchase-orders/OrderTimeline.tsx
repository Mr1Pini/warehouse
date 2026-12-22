import { memo } from "react";
import type { PurchaseOrder } from "../../shared/domain";
import { formatDateTime } from "../../shared/lib/format";
import { DescriptionList, TextLink } from "../../shared/ui";
import type { DescriptionItem } from "../../shared/ui";

export interface OrderTimelineProps {
  order: PurchaseOrder;
}

function timelineItems(order: PurchaseOrder): DescriptionItem[] {
  const steps = [
    { term: "Створено", at: order.created_at },
    { term: "Надіслано", at: order.sent_at },
    { term: "Отримано", at: order.received_at },
  ];
  return [
    { term: "Постачальник", description: <TextLink to={`/suppliers/${order.supplier.id}`}>{order.supplier.name}</TextLink> },
    ...steps.map((step) => ({ term: step.term, description: step.at ? formatDateTime(step.at) : "-" })),
  ];
}

export const OrderTimeline = memo(function OrderTimeline({ order }: OrderTimelineProps) {
  return <DescriptionList items={timelineItems(order)} />;
});
