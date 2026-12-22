import { useParams } from "react-router-dom";
import { PageHeader, QueryView } from "../../shared/ui";
import { useSupplier } from "./api";
import { SupplierForm } from "./SupplierForm";

const backTo = { to: "/suppliers", label: "До постачальників" };

export function SupplierFormPage() {
  const { id } = useParams();
  const supplierQuery = useSupplier(id);

  if (!id) {
    return (
      <>
        <PageHeader title="Новий постачальник" backTo={backTo} />
        <SupplierForm />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Редагування постачальника" backTo={backTo} />
      <QueryView query={supplierQuery}>{(supplier) => <SupplierForm key={supplier.id} supplier={supplier} />}</QueryView>
    </>
  );
}
