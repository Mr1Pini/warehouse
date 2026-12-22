import type { QueryKey } from "@tanstack/react-query";

export const queryKeys = {
  me: ["me"],
  products: ["products"],
  categories: ["products", "categories"],
  menu: ["menu"],
  sales: ["sales"],
  transactions: ["transactions"],
  inventory: ["inventory"],
  orders: ["purchase-orders"],
  suppliers: ["suppliers"],
  users: ["users"],
  notifications: ["notifications"],
  analytics: ["analytics"],
} as const;

export const STOCK_DEPENDENT_KEYS: readonly QueryKey[] = [
  queryKeys.products,
  queryKeys.menu,
  queryKeys.sales,
  queryKeys.transactions,
  queryKeys.inventory,
  queryKeys.orders,
  queryKeys.suppliers,
  queryKeys.notifications,
  queryKeys.analytics,
];
