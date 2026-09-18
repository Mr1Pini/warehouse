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
