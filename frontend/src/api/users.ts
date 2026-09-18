import { apiClient } from "./client";
import type { AppUser } from "./types";
import type { Role } from "../context/AuthContext";

export interface CreateUserPayload {
  full_name: string;
  email: string;
  password: string;
  role: Role;
}

export interface UpdateUserPayload {
  full_name?: string;
  email?: string;
  password?: string;
  role?: Role;
  is_active?: boolean;
}

export async function fetchUsers(): Promise<AppUser[]> {
  const { data } = await apiClient.get<AppUser[]>("/users");
  return data;
}

export async function createUser(payload: CreateUserPayload): Promise<AppUser> {
  const { data } = await apiClient.post<AppUser>("/users", payload);
  return data;
}

export async function updateUser(id: string, payload: UpdateUserPayload): Promise<AppUser> {
  const { data } = await apiClient.patch<AppUser>(`/users/${id}`, payload);
  return data;
}
