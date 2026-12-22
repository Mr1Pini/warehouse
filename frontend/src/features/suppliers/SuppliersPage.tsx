import { MANAGEMENT_ROLES } from "../../shared/domain";
import type { Supplier } from "../../shared/domain";
import { Card, DataTable, LinkButton, PageHeader, QueryView, TextLink } from "../../shared/ui";
import type { Column } from "../../shared/ui";
import { useAuth } from "../auth";
import { useSuppliers } from "./api";
import { RatingValue } from "./RatingValue";

const columns: Column<Supplier>[] = [
  {
    key: "name",
    header: "Постачальник",
    render: (supplier) => <TextLink to={`/suppliers/${supplier.id}`}>{supplier.name}</TextLink>,
  },
  { key: "contacts", header: "Контакти", className: "max-w-xs whitespace-normal", render: (supplier) => supplier.contact_info ?? "-" },
  { key: "products", header: "Позицій", align: "right", render: (supplier) => supplier.products_count ?? 0 },
  { key: "deliveries", header: "Поставок", align: "right", render: (supplier) => supplier.deliveries_count ?? 0 },
  { key: "rating", header: "Рейтинг", render: (supplier) => <RatingValue rating={supplier.rating} /> },
];

export function SuppliersPage() {
  const { hasRole } = useAuth();
  const suppliersQuery = useSuppliers();

  return (
    <>
      <PageHeader
        title="Постачальники"
        description="Рейтинг рахується з повноти поставок: скільки отримали від замовленого"
        actions={
          hasRole(MANAGEMENT_ROLES) && (
            <LinkButton to="/suppliers/new" icon="plus">
              Додати постачальника
            </LinkButton>
          )
        }
      />
      <Card flush>
        <QueryView query={suppliersQuery}>
          {(suppliers) => <DataTable caption="Постачальники" columns={columns} rows={suppliers} empty="Постачальників ще немає" />}
        </QueryView>
      </Card>
    </>
  );
}
