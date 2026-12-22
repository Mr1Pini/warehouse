import { http } from "../../shared/api/http";
import type { Role, User } from "../../shared/domain";

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: { id: string; full_name: string; email: string; role: Role };
}

export async function login(credentials: LoginCredentials): Promise<LoginResponse> {
  const { data } = await http.post<LoginResponse>("/auth/login", credentials);
  return data;
}

export async function fetchCurrentUser(): Promise<User> {
  const { data } = await http.get<User>("/auth/me");
  return data;
}
