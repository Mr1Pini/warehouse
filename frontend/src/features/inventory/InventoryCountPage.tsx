import { PageHeader, QueryView } from "../../shared/ui";
import { useProducts } from "../products";
import { InventorySheet } from "./InventorySheet";

export function InventoryCountPage() {
  const productsQuery = useProducts();

  return (
    <>
      <PageHeader
        title="Нова інвентаризація"
        description="Перерахуйте фактичні залишки. Поле вже заповнене обліковим значенням, змінюйте лише те, що не збігається"
        backTo={{ to: "/inventory", label: "До інвентаризацій" }}
      />
      <QueryView query={productsQuery}>{(products) => <InventorySheet products={products} />}</QueryView>
    </>
  );
}
