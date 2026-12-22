import { useParams } from "react-router-dom";
import { PageHeader, QueryView } from "../../shared/ui";
import { useProducts } from "../products";
import { useMenuItem } from "./api";
import { MenuItemForm } from "./MenuItemForm";

const backTo = { to: "/menu", label: "До меню" };
const recipeProductFilters = { include_inactive: true };

export function MenuItemFormPage() {
  const { id } = useParams();
  const itemQuery = useMenuItem(id);
  const productsQuery = useProducts(recipeProductFilters);

  if (!id) {
    return (
      <>
        <PageHeader title="Новий напій" description="Додайте техкарту, щоб продаж автоматично списував інгредієнти" backTo={backTo} />
        <QueryView query={productsQuery}>{(products) => <MenuItemForm products={products} />}</QueryView>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Техкарта напою" backTo={backTo} />
      <QueryView query={itemQuery}>
        {(item) => <QueryView query={productsQuery}>{(products) => <MenuItemForm key={item.id} item={item} products={products} />}</QueryView>}
      </QueryView>
    </>
  );
}
