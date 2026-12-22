import { z } from "zod";

export function hasUniqueValues<T>(key: (item: T) => string) {
  return (items: T[]) => new Set(items.map(key)).size === items.length;
}

export const uniqueProducts = hasUniqueValues((item: { product_id: string }) => item.product_id);

export const productIdField = z.string().uuid("Некоректна позиція");
