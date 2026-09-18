import { NavLink } from "react-router-dom";

const menuItems = [
  { to: "/", label: "Дашборд" },
  { to: "/products", label: "Товари" },
  { to: "/suppliers", label: "Постачальники" },
  { to: "/transactions", label: "Операції" },
  { to: "/inventory", label: "Інвентаризація" },
  { to: "/analytics", label: "Аналітика" },
  { to: "/notifications", label: "Сповіщення" },
];

export default function Sidebar() {
  return (
    <aside className="flex h-screen w-60 shrink-0 flex-col border-r border-gray-200 bg-white">
      <div className="px-4 py-5">
        <span className="text-lg font-semibold text-gray-900">Warehouse</span>
      </div>

      <nav className="flex-1 space-y-1 px-2">
        {menuItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            className={({ isActive }) =>
              `flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                isActive ? "bg-accent text-white" : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
