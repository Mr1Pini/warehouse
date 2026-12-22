import { Outlet } from "react-router-dom";
import type { Role } from "../../shared/domain";
import { LinkButton, StateMessage } from "../../shared/ui";
import { useAuth } from "./useAuth";

export interface RequireRoleProps {
  roles: Role[];
}

export function RequireRole({ roles }: RequireRoleProps) {
  const { hasRole } = useAuth();

  if (!hasRole(roles)) {
    return (
      <StateMessage kind="empty" isPageTitle title="Немає доступу до цього розділу">
        <p className="mb-4">Розділ доступний лише для ролей з відповідними правами. Зверніться до адміністратора.</p>
        <LinkButton to="/" variant="secondary" size="sm">
          На головну
        </LinkButton>
      </StateMessage>
    );
  }
  return <Outlet />;
}
