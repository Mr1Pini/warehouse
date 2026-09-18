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
