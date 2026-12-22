import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ALL_OPTION, labelOptions, MANAGEMENT_ROLES, StockStatusBadge, stockStatusLabels, withoutAll } from "../../shared/domain";
import type { Product, StockStatus, WithAll } from "../../shared/domain";
import { useDebouncedValue } from "../../shared/hooks/useDebouncedValue";
import { formatMoney, formatQuantity, joinMeta } from "../../shared/lib/format";
import { Button, Card, DataTable, LinkButton, MutationError, PageHeader, QueryView, SegmentedControl, SelectInput, TextInput, TextLink } from "../../shared/ui";
import type { Column, RowTone } from "../../shared/ui";
import { useAuth } from "../auth";
import { LABELS_DOWNLOAD_ERROR, useLabelsDownload } from "../reports";
import { useCategories, useProducts } from "./api";
import { ScanToAdd } from "./ScanToAdd";

const statusOptions = labelOptions(stockStatusLabels, { all: "Усі" });

const rowTones: Record<StockStatus, RowTone | undefined> = { DEFICIT: "danger", REORDER: undefined, OK: undefined };

function productTone(product: Product): RowTone | undefined {
  return rowTones[product.status];
}

const baseColumns: Column<Product>[] = [
  {
    key: "name",
    header: "Інгредієнт",
    render: (product) => (
      <div className="flex flex-col">
        <TextLink to={`/products/${product.id}`}>{product.name}</TextLink>
        <span className="text-xs text-ink-500">{joinMeta(product.sku, product.barcode, !product.is_active && "неактивний")}</span>
      </div>
    ),
  },
  { key: "category", header: "Категорія", render: (product) => product.category },
  { key: "quantity", header: "Залишок", align: "right", render: (product) => formatQuantity(product.quantity, product.unit) },
  {
    key: "levels",
    header: "Мін. / норма",
    align: "right",
    render: (product) => `${formatQuantity(product.min_threshold, product.unit)} / ${formatQuantity(product.par_level, product.unit)}`,
  },
  { key: "status", header: "Стан", render: (product) => <StockStatusBadge status={product.status} /> },
  { key: "price", header: "Ціна закупівлі", align: "right", render: (product) => formatMoney(product.purchase_price) },
  { key: "supplier", header: "Постачальник", render: (product) => product.supplier?.name ?? "-" },
];

const managementColumns: Column<Product>[] = [
  ...baseColumns,
  {
    key: "actions",
    header: <span className="sr-only">Дії</span>,
    render: (product) => (
      <TextLink to={`/products/${product.id}/edit`} className="text-sm">
        Змінити
      </TextLink>
    ),
  },
];

export function ProductsPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole(MANAGEMENT_ROLES);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<WithAll<StockStatus>>(ALL_OPTION);
  const debouncedSearch = useDebouncedValue(search.trim());
  const navigate = useNavigate();
  const labelsMutation = useLabelsDownload();

  const productsQuery = useProducts({
    search: debouncedSearch || undefined,
    category: category || undefined,
    status: withoutAll(status),
    include_inactive: canManage,
  });
  const categoriesQuery = useCategories();
  const categoryOptions = useMemo(() => (categoriesQuery.data ?? []).map((item) => ({ value: item, label: item })), [categoriesQuery.data]);
  const labelledIds = (productsQuery.data ?? []).filter((product) => product.barcode && product.is_active).map((product) => product.id);

  return (
    <>
      <PageHeader
        title="Інгредієнти"
        description="Сировина, сиропи, топінги й упаковка з поточними залишками"
        actions={
          canManage && (
            <>
              <Button
                variant="secondary"
                icon="printer"
                loading={labelsMutation.isPending}
                disabledReason={labelledIds.length === 0 ? "У відфільтрованих позиціях немає штрихкодів" : null}
                onClick={() => labelsMutation.mutate({ productIds: labelledIds })}
              >
                Етикетки ({labelledIds.length})
              </Button>
              <LinkButton to="/products/new" icon="plus">
                Додати інгредієнт
              </LinkButton>
            </>
          )
        }
      />

      <Card>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <TextInput
              type="search"
              aria-label="Пошук за назвою, артикулом або штрихкодом"
              placeholder="Пошук: назва, артикул, штрихкод"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="max-w-xs"
            />
            <SelectInput
              aria-label="Категорія"
              placeholder="Усі категорії"
              options={categoryOptions}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="max-w-xs"
            />
            <SegmentedControl label="Стан запасу" options={statusOptions} value={status} onChange={setStatus} />
          </div>
          <ScanToAdd label="Відкрити картку за штрихкодом" onProduct={(product) => navigate(`/products/${product.id}`)} />
          <MutationError error={labelsMutation.error} fallback={LABELS_DOWNLOAD_ERROR} compact />
        </div>
      </Card>

      <Card flush>
        <QueryView query={productsQuery}>
          {(products) => (
            <DataTable
              caption="Інгредієнти"
              columns={canManage ? managementColumns : baseColumns}
              rows={products}
              getRowTone={productTone}
              empty="Нічого не знайдено за цими фільтрами"
            />
          )}
        </QueryView>
      </Card>
    </>
  );
}
