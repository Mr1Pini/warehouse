export const ROLES = ["ADMIN", "MANAGER", "BARISTA"] as const;
export const UNITS = ["KG", "L", "PCS"] as const;

export type Role = (typeof ROLES)[number];
export type Unit = (typeof UNITS)[number];
export type StockStatus = "DEFICIT" | "REORDER" | "OK";
export type TransactionType = "INCOMING" | "CONSUMPTION" | "WRITE_OFF" | "ADJUSTMENT";
export type OrderStatus = "DRAFT" | "SENT" | "RECEIVED" | "CANCELLED";
export type NotificationKind = "DEFICIT" | "EXPIRY";

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface PersonRef {
  id: string;
  full_name: string;
}

export interface ProductRef {
  id: string;
  sku: string;
  name: string;
  unit: Unit;
}

export interface User {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  is_active: boolean;
  created_at: string;
}

export interface Supplier {
  id: string;
  name: string;
  contact_info: string | null;
  rating: number | null;
  created_at: string;
  products_count?: number;
  deliveries_count?: number;
}

export interface Product extends ProductRef {
  barcode: string | null;
  category: string;
  quantity: number;
  purchase_price: number;
  min_threshold: number;
  par_level: number;
  shelf_life_days: number | null;
  status: StockStatus;
  stock_value: number;
  supplier_id: string | null;
  supplier: { id: string; name: string } | null;
  is_active: boolean;
}

export interface RecipeLine {
  id: string;
  product_id: string;
  quantity: number;
  cost: number;
  product: ProductRef & { quantity: number; purchase_price: number; is_active: boolean };
}

export interface MenuItem {
  id: string;
  name: string;
  category: string;
  price: number;
  is_active: boolean;
  recipe: RecipeLine[];
  cost_per_serving: number;
  margin: number;
  food_cost_percent: number;
  available_portions: number;
  limiting_product: string | null;
}

export interface TransactionItem {
  id: string;
  product_id: string;
  ordered_quantity: number | null;
  quantity: number;
  price: number;
  total: number;
  product: ProductRef & { category: string };
}

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  reason: string | null;
  created_at: string;
  user: PersonRef;
  supplier: { id: string; name: string } | null;
  purchase_order: { id: number } | null;
  sale: { id: string } | null;
  inventory_session: { id: string } | null;
  items: TransactionItem[];
  total_amount: number;
}

export interface SaleItem {
  id: string;
  menu_item_id: string;
  quantity: number;
  price: number;
  unit_cost: number;
  menu_item: { id: string; name: string; category: string };
}

export interface Sale {
  id: string;
  note: string | null;
  created_at: string;
  user: PersonRef;
  transaction_id: string;
  items: SaleItem[];
  portions: number;
  revenue: number;
  cost: number;
  food_cost_percent: number;
}

export interface InventoryCount {
  id: string;
  product_id: string;
  expected_qty: number;
  actual_qty: number;
  difference: number;
  price: number;
  difference_value: number;
  product: ProductRef & { category: string };
}

export interface InventorySession {
  id: string;
  note: string | null;
  created_at: string;
  user: PersonRef;
  transaction: { id: string } | null;
  counts: InventoryCount[];
  positions: number;
  mismatches: number;
  shortage_value: number;
  surplus_value: number;
}

export interface PurchaseOrderItem {
  id: string;
  product_id: string;
  quantity: number;
  price: number;
  total: number;
  product: ProductRef & { quantity: number; par_level: number };
}

export interface PurchaseOrder {
  id: number;
  number: string;
  status: OrderStatus;
  note: string | null;
  created_at: string;
  sent_at: string | null;
  received_at: string | null;
  supplier: { id: string; name: string; contact_info: string | null };
  user: PersonRef;
  receipt: { id: string; created_at: string } | null;
  items: PurchaseOrderItem[];
  total_amount: number;
}

export interface StockBatch {
  id: string;
  initial_qty: number;
  remaining_qty: number;
  received_at: string;
  expires_at: string | null;
  days_left: number | null;
  is_expired: boolean;
}

export interface Notification {
  id: string;
  kind: NotificationKind;
  message: string;
  is_read: boolean;
  created_at: string;
  product: ProductRef & { quantity: number; min_threshold: number; par_level: number };
  batch: { id: string; remaining_qty: number; expires_at: string | null } | null;
}
