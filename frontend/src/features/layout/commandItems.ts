import type { Product, Supplier } from "../../shared/domain";
import { unitLabels } from "../../shared/domain";
import { formatNumber } from "../../shared/lib/format";
import type { IconName } from "../../shared/ui";
import type { NavigationGroup } from "./navigation";

export interface CommandItem {
  id: string;
  to: string;
  label: string;
  hint: string;
  icon: IconName;
  keywords: string;
  product?: Product;
}

export interface CommandSection {
  title: string;
  items: CommandItem[];
}

const MAX_ITEMS_PER_SECTION = 6;

const normalize = (value: string) => value.trim().toLocaleLowerCase("uk");

export function pageItems(groups: NavigationGroup[]): CommandItem[] {
  return groups.flatMap((group) =>
    group.items.map((item) => ({
      id: `page:${item.to}`,
      to: item.to,
      label: item.label,
      hint: group.title,
      icon: item.icon,
      keywords: normalize(`${item.label} ${group.title}`),
    })),
  );
}

export function productItems(products: Product[]): CommandItem[] {
  return products.map((product) => ({
    id: `product:${product.id}`,
    to: `/products/${product.id}`,
    label: product.name,
    hint: `${product.sku}, залишок ${formatNumber(product.quantity)} ${unitLabels[product.unit]}`,
    icon: "ingredients",
    keywords: normalize(`${product.name} ${product.sku} ${product.barcode ?? ""} ${product.category}`),
    product,
  }));
}

export function supplierItems(suppliers: Supplier[]): CommandItem[] {
  return suppliers.map((supplier) => ({
    id: `supplier:${supplier.id}`,
    to: `/suppliers/${supplier.id}`,
    label: supplier.name,
    hint: supplier.contact_info ?? "Постачальник",
    icon: "suppliers",
    keywords: normalize(`${supplier.name} ${supplier.contact_info ?? ""}`),
  }));
}

export function filterSections(sections: CommandSection[], query: string): CommandSection[] {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return sections
    .map((section) => ({
      ...section,
      items: section.items
        .filter((item) => terms.every((term) => item.keywords.includes(term)))
        .slice(0, MAX_ITEMS_PER_SECTION),
    }))
    .filter((section) => section.items.length > 0);
}
