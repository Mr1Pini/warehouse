import { useQuery } from "@tanstack/react-query";
import { http } from "../../shared/api/http";
import { queryKeys } from "../../shared/api/queryKeys";
import type { Role, User } from "../../shared/domain";

export interface UserInput {
  full_name: string;
  email: string;
  role: Role;
  password?: string;
  is_active?: boolean;
}

export async function fetchUsers(): Promise<User[]> {
  const { data } = await http.get<User[]>("/users");
  return data;
}

export async function fetchUser(id: string): Promise<User> {
  const { data } = await http.get<User>(`/users/${id}`);
  return data;
}

export async function createUser(input: UserInput & { password: string }): Promise<User> {
  const { data } = await http.post<User>("/users", input);
  return data;
}

export async function updateUser(id: string, input: Partial<UserInput>): Promise<User> {
  const { data } = await http.patch<User>(`/users/${id}`, input);
  return data;
}

export function useUsers() {
  return useQuery({ queryKey: [...queryKeys.users, "list"], queryFn: fetchUsers });
}

export function useUser(id: string | undefined) {
  return useQuery({ queryKey: [...queryKeys.users, "detail", id], queryFn: () => fetchUser(id!), enabled: Boolean(id) });
}
