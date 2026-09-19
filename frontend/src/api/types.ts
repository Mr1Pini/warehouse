import type { Role } from "../context/AuthContext";

export interface AppUser {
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
}

export type TransactionType = "INCOMING" | "OUTGOING" | "WRITE_OFF" | "ADJUSTMENT";

export interface Notification {
  id: string;
  product_id: string;
  message: string;
  is_read: boolean;
  created_at: string;
  product: { id: string; sku: string; name: string; quantity: number; min_threshold: number };
}

export interface NotificationListResponse {
  items: Notification[];
  total: number;
  unread_count: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface TopProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  units_sold: number;
  revenue: number;
}

export interface StaleProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  quantity: number;
  stock_value: number;
  last_sale_at: string | null;
  days_without_sale: number | null;
}

export interface SalesTrendPoint {
  period: string;
  revenue: number;
  units: number;
  orders: number;
}

export interface SalesTrend {
  group_by: string;
  from: string;
  to: string;
  total_revenue: number;
  total_units: number;
  points: SalesTrendPoint[];
}

export interface MarginProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  purchase_price: number;
  selling_price: number;
  margin: number;
  margin_percent: number;
  quantity: number;
}

export interface MarginCategory {
  category: string;
  products: number;
  avg_margin: number;
  avg_margin_percent: number;
}

export interface FinancialSummary {
  expenses: number;
  revenue: number;
}

export interface SupplierRating {
  id: string;
  name: string;
  contact_info: string | null;
  rating: number | null;
  deliveries: number;
}

export interface InventoryCheck {
  id: string;
  product_id: string;
  user_id: string;
  expected_qty: number;
  actual_qty: number;
  difference: number;
  transaction_id: string | null;
  created_at: string;
  product: { id: string; sku: string; name: string; category: string };
  user: { id: string; full_name: string };
  transaction: { id: string; type: TransactionType; created_at: string } | null;
}

export interface InventoryCheckListResponse {
  items: InventoryCheck[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ExpectedQuantity {
  product_id: string;
  sku: string;
  name: string;
  expected_qty: number;
}

export interface TransactionItem {
  id: string;
  transaction_id: string;
  product_id: string;
  ordered_quantity: number | null;
  quantity: number;
  price: number;
  total: number;
  product: { id: string; sku: string; name: string; category: string };
}

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  client_name: string | null;
  supplier_id: string | null;
  reason: string | null;
  created_at: string;
  user: { id: string; full_name: string; email: string };
  supplier: { id: string; name: string } | null;
  items: TransactionItem[];
  total_amount: number;
  inventory_check: { expected_qty: number; actual_qty: number; difference: number } | null;
}

export interface TransactionListResponse {
  items: Transaction[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  purchase_price: number;
  selling_price: number;
  quantity: number;
  min_threshold: number;
  supplier_id: string | null;
  supplier: { id: string; name: string } | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}
