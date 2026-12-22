import { useMemo } from "react";
import { useAuth } from "../auth";
import { navigation } from "./navigation";
import type { NavigationGroup } from "./navigation";

export function useVisibleNavigation(): NavigationGroup[] {
  const { hasRole } = useAuth();
  return useMemo(
    () =>
      navigation
        .map((group) => ({ ...group, items: group.items.filter((item) => !item.roles || hasRole(item.roles)) }))
        .filter((group) => group.items.length > 0),
    [hasRole],
  );
}
