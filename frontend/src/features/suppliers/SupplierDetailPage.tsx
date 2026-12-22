import { useNavigate, useParams } from "react-router-dom";
import { queryKeys } from "../../shared/api/queryKeys";
import { useRefreshingMutation } from "../../shared/api/useRefreshingMutation";
import { MANAGEMENT_ROLES } from "../../shared/domain";
import { formatDateTime, formatMoney, formatQuantity, shortId } from "../../shared/lib/format";
import { Card, ConfirmButton, DataTable, LinkButton, MutationError, PageHeader, QueryView, StatTile, TextLink } from "../../shared/ui";
import type { Column } from "../../shared/ui";
import { useAuth } from "../auth";
import { deleteSupplier, useSupplier } from "./api";
import type { SupplierDelivery, SupplierDetails } from "./api";
import { RatingValue } from "./RatingValue";

const productColumns: Column<SupplierDetails["products"][number]>[] = [
  { key: "name", header: "Інгредієнт", render: (product) => product.name },
  { key: "sku", header: "Артикул", render: (product) => product.sku },
  { key: "quantity", header: "Залишок", align: "right", render: (product) => formatQuantity(product.quantity, product.unit) },
];

const deliveryColumns: Column<SupplierDelivery>[] = [
  {
    key: "id",
    header: "Документ",
    render: (delivery) => <TextLink to={`/transactions/${delivery.id}`}>{shortId(delivery.id)}</TextLink>,
  },
  { key: "date", header: "Дата", render: (delivery) => formatDateTime(delivery.created_at) },
  { key: "items", header: "Позицій", align: "right", render: (delivery) => delivery.items_count },
  {
    key: "short",
    header: "Недопоставка",
    align: "right",
    render: (delivery) => (delivery.short_items > 0 ? <span className="text-status-danger">{delivery.short_items}</span> : "-"),
  },
  { key: "total", header: "Сума", align: "right", render: (delivery) => formatMoney(delivery.total_amount) },
];

export function SupplierDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const canManage = hasRole(MANAGEMENT_ROLES);
  const supplierQuery = useSupplier(id);
  const deletion = useRefreshingMutation(deleteSupplier, [queryKeys.suppliers, queryKeys.products]);

  const remove = (supplierId: string) => deletion.mutate(supplierId, { onSuccess: () => navigate("/suppliers") });

  return (
    <QueryView query={supplierQuery}>
      {(supplier) => (
        <>
          <PageHeader
            title={supplier.name}
            description={supplier.contact_info ?? "Контакти не вказано"}
            backTo={{ to: "/suppliers", label: "До постачальників" }}
            actions={
              canManage && (
                <>
                  <LinkButton to={`/suppliers/${supplier.id}/edit`} variant="secondary">
                    Змінити
                  </LinkButton>
                  <ConfirmButton variant="ghost" icon="trash" confirmLabel="Так, видалити" loading={deletion.isPending} onConfirm={() => remove(supplier.id)}>
                    Видалити
                  </ConfirmButton>
                </>
              )
            }
          />
          <MutationError error={deletion.error} />
          <div className="grid gap-4 sm:grid-cols-3">
            <StatTile label="Рейтинг" value={<RatingValue rating={supplier.rating} />} />
            <StatTile label="Інгредієнтів" value={supplier.products_count ?? 0} />
            <StatTile label="Поставок" value={supplier.deliveries_count ?? 0} />
          </div>
          <Card title="Останні поставки" flush>
            <DataTable caption="Поставки" columns={deliveryColumns} rows={supplier.deliveries} empty="Поставок ще не було" />
          </Card>
          <Card title="Інгредієнти постачальника" flush>
            <DataTable caption="Інгредієнти" columns={productColumns} rows={supplier.products} empty="За постачальником не закріплено інгредієнтів" />
          </Card>
        </>
      )}
    </QueryView>
  );
}
