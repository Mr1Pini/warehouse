import { useParams } from "react-router-dom";
import { PageHeader, QueryView } from "../../shared/ui";
import { useSuppliers } from "../suppliers";
import { useProduct } from "./api";
import { ProductForm } from "./ProductForm";

const backTo = { to: "/products", label: "До інгредієнтів" };

export function ProductFormPage() {
  const { id } = useParams();
  const productQuery = useProduct(id);
  const suppliersQuery = useSuppliers();

  if (!id) {
    return (
      <>
        <PageHeader title="Новий інгредієнт" description="Залишок стартує з нуля і змінюється лише через прихід" backTo={backTo} />
        <QueryView query={suppliersQuery}>{(suppliers) => <ProductForm suppliers={suppliers} />}</QueryView>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Редагування інгредієнта" backTo={backTo} />
      <QueryView query={productQuery}>
        {(product) => <QueryView query={suppliersQuery}>{(suppliers) => <ProductForm key={product.id} product={product} suppliers={suppliers} />}</QueryView>}
      </QueryView>
    </>
  );
}
