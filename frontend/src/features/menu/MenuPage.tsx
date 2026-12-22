import { useState } from "react";
import { MANAGEMENT_ROLES } from "../../shared/domain";
import type { MenuItem } from "../../shared/domain";
import { useDebouncedValue } from "../../shared/hooks/useDebouncedValue";
import { formatMoney, formatPercent, joinMeta } from "../../shared/lib/format";
import { Badge, Card, DataTable, LinkButton, PageHeader, QueryView, TextInput, TextLink } from "../../shared/ui";
import type { Column } from "../../shared/ui";
import { useAuth } from "../auth";
import { useMenu } from "./api";
import { foodCostTone, TARGET_FOOD_COST_PERCENT } from "./foodCost";

const LOW_PORTIONS = 10;

const baseColumns: Column<MenuItem>[] = [
  {
    key: "name",
    header: "Напій",
    render: (item) => (
      <div className="flex flex-col">
        <span className="font-medium">{item.name}</span>
        <span className="text-xs text-ink-500">{joinMeta(item.category, `${item.recipe.length} інгр.`)}</span>
      </div>
    ),
  },
  { key: "price", header: "Ціна", align: "right", render: (item) => formatMoney(item.price) },
  { key: "cost", header: "Собівартість", align: "right", render: (item) => formatMoney(item.cost_per_serving) },
  { key: "margin", header: "Маржа", align: "right", render: (item) => formatMoney(item.margin) },
  {
    key: "food_cost",
    header: "Фудкост",
    render: (item) => <Badge tone={foodCostTone(item.food_cost_percent)}>{formatPercent(item.food_cost_percent)}</Badge>,
  },
  {
    key: "portions",
    header: "Можна приготувати",
    render: (item) => (
      <div className="flex flex-col">
        <span className={item.available_portions < LOW_PORTIONS ? "font-medium text-status-danger" : undefined}>{item.available_portions} порц.</span>
        {item.limiting_product && <span className="text-xs text-ink-500">обмежує: {item.limiting_product}</span>}
      </div>
    ),
  },
  { key: "state", header: "Стан", render: (item) => (item.is_active ? <Badge tone="success">У меню</Badge> : <Badge>Прихований</Badge>) },
];

const managementColumns: Column<MenuItem>[] = [
  ...baseColumns,
  {
    key: "actions",
    header: <span className="sr-only">Дії</span>,
    render: (item) => (
      <TextLink to={`/menu/${item.id}/edit`} className="text-sm">
        Техкарта
      </TextLink>
    ),
  },
];

export function MenuPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole(MANAGEMENT_ROLES);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim());
  const menuQuery = useMenu({ search: debouncedSearch || undefined, include_inactive: canManage });

  return (
    <>
      <PageHeader
        title="Меню і техкарти"
        description={`Собівартість порції рахується з техкарти за поточними цінами закупівлі. Ціль фудкосту - до ${TARGET_FOOD_COST_PERCENT}%`}
        actions={
          canManage && (
            <LinkButton to="/menu/new" icon="plus">
              Новий напій
            </LinkButton>
          )
        }
      />
      <Card flush>
        <div className="border-b border-ink-100 p-4">
          <TextInput
            type="search"
            aria-label="Пошук напою"
            placeholder="Пошук напою"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="max-w-xs"
          />
        </div>
        <QueryView query={menuQuery}>
          {(items) => <DataTable caption="Меню" columns={canManage ? managementColumns : baseColumns} rows={items} empty="Напоїв не знайдено" />}
        </QueryView>
      </Card>
    </>
  );
}
