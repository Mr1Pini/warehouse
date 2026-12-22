import { createContext } from "react";
import type { Role, User } from "../../shared/domain";
import type { LoginCredentials } from "./api";

export interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  loadError: string | null;
  reload: () => void;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => void;
  hasRole: (roles: Role[]) => boolean;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
