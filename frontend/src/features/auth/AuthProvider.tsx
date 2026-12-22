import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getErrorMessage, onUnauthorized, tokenStorage } from "../../shared/api/http";
import { queryKeys } from "../../shared/api/queryKeys";
import type { Role } from "../../shared/domain";
import { fetchCurrentUser, login as loginRequest } from "./api";
import type { LoginCredentials } from "./api";
import { AuthContext } from "./authContext";
import type { AuthContextValue } from "./authContext";

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState(tokenStorage.get);

  const meQuery = useQuery({
    queryKey: queryKeys.me,
    queryFn: fetchCurrentUser,
    enabled: Boolean(token),
    staleTime: Infinity,
    retry: false,
  });

  const logout = useCallback(() => {
    tokenStorage.clear();
    setToken(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => onUnauthorized(logout), [logout]);

  const login = useCallback(
    async (credentials: LoginCredentials) => {
      const response = await loginRequest(credentials);
      tokenStorage.set(response.token);
      queryClient.clear();
      setToken(response.token);
    },
    [queryClient],
  );

  const user = token ? (meQuery.data ?? null) : null;

  const { refetch } = meQuery;
  const reload = useCallback(() => void refetch(), [refetch]);
  const loadError = token && meQuery.isError ? getErrorMessage(meQuery.error) : null;

  const hasRole = useCallback((roles: Role[]) => Boolean(user && roles.includes(user.role)), [user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(token),
      isLoading: Boolean(token) && meQuery.isPending,
      loadError,
      reload,
      login,
      logout,
      hasRole,
    }),
    [user, token, meQuery.isPending, loadError, reload, login, logout, hasRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
