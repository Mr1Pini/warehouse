import { Link, useParams } from "react-router-dom";
import { MANAGEMENT_ROLES, OrderStatusBadge } from "../../shared/domain";
import type { PurchaseOrderItem } from "../../shared/domain";
import { formatDateTime, formatMoney, formatQuantity, joinMeta, shortId } from "../../shared/lib/format";
import { Alert, Card, DataTable, PageHeader, QueryView } from "../../shared/ui";
import type { Column } from "../../shared/ui";
import { useAuth } from "../auth";
import { NotFoundPage } from "../layout";
import { useProducts } from "../products";
import { DocumentExport } from "../reports";
import { useOrder } from "./api";
import { DraftEditor } from "./DraftEditor";
import { OrderTimeline } from "./OrderTimeline";
import { ReceiveForm } from "./ReceiveForm";
import { SentOrderActions } from "./SentOrderActions";

const itemColumns: Column<PurchaseOrderItem>[] = [
  { key: "product", header: "Інгредієнт", render: (item) => item.product.name },
  { key: "quantity", header: "Кількість", align: "right", render: (item) => formatQuantity(item.quantity, item.product.unit) },
  { key: "price", header: "Ціна", align: "right", render: (item) => formatMoney(item.price) },
  { key: "total", header: "Сума", align: "right", render: (item) => formatMoney(item.total) },
];

const backTo = { to: "/orders", label: "До замовлень" };
const allProductFilters = {};

export function OrderDetailPage() {
  const { id } = useParams();
  const orderId = Number(id);
  const isValidId = Number.isInteger(orderId) && orderId > 0;
  const orderQuery = useOrder(isValidId ? orderId : undefined);
  const { hasRole } = useAuth();
  const canManage = hasRole(MANAGEMENT_ROLES);
  const isEditableDraft = orderQuery.data?.status === "DRAFT" && canManage;
  const productsQuery = useProducts(allProductFilters, { enabled: isEditableDraft });

  if (!isValidId) {
    return <NotFoundPage />;
  }

  return (
    <QueryView query={orderQuery}>
      {(order) => (
        <>
          <PageHeader
            title={
              <span className="flex flex-wrap items-center gap-3">
                Замовлення {order.number}
                <OrderStatusBadge status={order.status} />
              </span>
            }
            description={joinMeta(`Склав ${order.user.full_name}`, order.note)}
            backTo={backTo}
            actions={<DocumentExport kind="order" id={order.id} />}
          />
          <Card>
            <OrderTimeline order={order} />
          </Card>

          {isEditableDraft && <QueryView query={productsQuery}>{(products) => <DraftEditor key={order.id} order={order} products={products} />}</QueryView>}
          {order.status === "SENT" && <ReceiveForm key={order.id} order={order} />}
          {order.status === "SENT" && canManage && <SentOrderActions order={order} />}

          {(order.status === "RECEIVED" || order.status === "CANCELLED" || (order.status === "DRAFT" && !canManage)) && (
            <Card title="Позиції" flush>
              <DataTable caption="Позиції замовлення" columns={itemColumns} rows={order.items} empty="Замовлення порожнє" />
            </Card>
          )}

          {order.receipt && (
            <Alert tone="success" title="Поставку прийнято">
              Документ приходу{" "}
              <Link to={`/transactions/${order.receipt.id}`} className="font-medium underline">
                {shortId(order.receipt.id)}
              </Link>{" "}
              від {formatDateTime(order.receipt.created_at)}
            </Alert>
          )}
        </>
      )}
    </QueryView>
  );
}
