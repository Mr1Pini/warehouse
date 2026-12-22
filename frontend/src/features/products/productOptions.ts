import type { Product } from "../../shared/domain";
import { formatQuantity } from "../../shared/lib/format";
import type { SelectOption } from "../../shared/ui";

export function toProductOptions(products: Product[]): SelectOption[] {
  return products.map((product) => ({
    value: product.id,
    label: product.is_active
      ? `${product.name} · ${formatQuantity(product.quantity, product.unit)}`
      : `${product.name} · неактивний`,
  }));
}

export function indexProducts(products: Product[] | undefined): Map<string, Product> {
  return new Map((products ?? []).map((product) => [product.id, product]));
}
