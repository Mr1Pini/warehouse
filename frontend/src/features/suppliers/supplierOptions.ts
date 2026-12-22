import type { Supplier } from "../../shared/domain";
import type { SelectOption } from "../../shared/ui";

export function toSupplierOptions(suppliers: Supplier[] | undefined): SelectOption[] {
  return (suppliers ?? []).map((supplier) => ({ value: supplier.id, label: supplier.name }));
}
