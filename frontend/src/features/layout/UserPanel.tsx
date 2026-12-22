import { memo } from "react";
import { useNavigate } from "react-router-dom";
import { roleLabels } from "../../shared/domain";
import { IconButton } from "../../shared/ui";
import { useAuth } from "../auth";

export const UserPanel = memo(function UserPanel() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) {
    return null;
  }

  return (
    <div className="flex items-center gap-3 border-t border-tapioca-line px-4 py-4">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-sidebar-text">{user.full_name}</p>
        <p className="text-xs text-sidebar-muted">{roleLabels[user.role]}</p>
      </div>
      <IconButton
        icon="logout"
        label="Вийти"
        tone="sidebar"
        onClick={() => {
          logout();
          navigate("/login", { replace: true });
        }}
      />
    </div>
  );
});
