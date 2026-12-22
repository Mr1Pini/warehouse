import { Navigate, Outlet, useLocation } from "react-router-dom";
import { StateMessage } from "../../shared/ui";
import { useAuth } from "./useAuth";

export function RequireAuth() {
  const { isAuthenticated, isLoading, user, loadError, reload } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (loadError) {
    return (
      <StateMessage kind="error" isPageTitle title="Не вдалося підключитися до сервера" onRetry={reload}>
        {loadError}
      </StateMessage>
    );
  }
  if (isLoading || !user) {
    return <StateMessage kind="loading" />;
  }
  return <Outlet />;
}
