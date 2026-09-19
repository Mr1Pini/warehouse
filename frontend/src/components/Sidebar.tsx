import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import type { Role } from "../context/AuthContext";

// Лінійні іконки в одному стилі: 20×20, штрих 1.7, без заливки —
// щоб лишались тихим орієнтиром, а не декором (розділ 8).
const icons = {
  dashboard: "M4 13h7V4H4zM13 8h7V4h-7zM13 20h7v-9h-7zM4 20h7v-5H4z",
  products: "M21 8l-9-5-9 5 9 5zM3 8v8l9 5 9-5V8M12 13v8",
  suppliers: "M3 17V8l7-4 7 4M3 17l7 4 7-4M3 17h14M17 12h4v5h-4z",
  transactions: "M4 8h13M14 5l3 3-3 3M20 16H7M10 13l-3 3 3 3",
  inventory: "M9 5H5v14h14v-4M9 5h10v6M9 5v6h10M13 15l2 2 4-4",
  analytics: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  notifications: "M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0",
  reports: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4",
  users: "M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6M22 20v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
};

const menuItems: { to: string; label: string; icon: keyof typeof icons; allowed?: Role[] }[] = [
  { to: "/", label: "Дашборд", icon: "dashboard" },
  { to: "/products", label: "Товари", icon: "products" },
  { to: "/suppliers", label: "Постачальники", icon: "suppliers" },
  { to: "/transactions", label: "Операції", icon: "transactions" },
  { to: "/inventory", label: "Інвентаризація", icon: "inventory" },
  { to: "/analytics", label: "Аналітика", icon: "analytics", allowed: ["ADMIN", "MANAGER"] },
  { to: "/notifications", label: "Сповіщення", icon: "notifications" },
  { to: "/reports", label: "Звіти", icon: "reports", allowed: ["ADMIN", "MANAGER"] },
  { to: "/users", label: "Користувачі", icon: "users", allowed: ["ADMIN"] },
];

export default function Sidebar() {
  const { user } = useAuth();

  const visibleItems = menuItems.filter((item) => !item.allowed || (user && item.allowed.includes(user.role)));

  return (
    <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col self-start bg-sidebar">
      <div className="flex items-center gap-2.5 px-4 py-5">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-sidebar-accent text-sm font-bold text-sidebar">
          W
        </span>
        <span className="text-base font-semibold text-sidebar-text">Warehouse</span>
      </div>

      <nav className="flex-1 space-y-0.5 px-2">
        {visibleItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-sidebar-active text-sidebar-accent"
                  : "text-sidebar-muted hover:bg-sidebar-active/60 hover:text-sidebar-text"
              }`
            }
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="shrink-0"
              aria-hidden="true"
            >
              <path d={icons[item.icon]} />
            </svg>
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 px-4 py-4 text-xs text-sidebar-muted">
        Система складського обліку
      </div>
    </aside>
  );
}
