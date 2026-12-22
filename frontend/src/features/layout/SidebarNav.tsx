import { memo } from "react";
import { NavLink } from "react-router-dom";
import { cx } from "../../shared/lib/cx";
import { Icon } from "../../shared/ui";
import { useVisibleNavigation } from "./useVisibleNavigation";

const END_MATCH_PATHS = new Set(["/", "/sales"]);

export const SidebarNav = memo(function SidebarNav() {
  const groups = useVisibleNavigation();

  return (
    <nav aria-label="Основна навігація" className="flex flex-col gap-6 px-3">
      {groups.map((group) => (
        <div key={group.title} className="flex flex-col gap-0.5">
          <p className="px-3 pb-1.5 text-xs text-sidebar-muted">{group.title}</p>
          {group.items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={END_MATCH_PATHS.has(item.to)}
              className={({ isActive }) =>
                cx(
                  "flex items-center gap-3 rounded-full px-3 py-2 text-sm font-medium transition-colors",
                  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-sidebar-accent",
                  isActive
                    ? "bg-sidebar-active text-sidebar-accent shadow-[inset_0_0_0_1px_theme(colors.tapioca.line)]"
                    : "text-sidebar-muted hover:bg-sidebar-active/60 hover:text-sidebar-text",
                )
              }
            >
              <Icon name={item.icon} />
              {item.label}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
});
