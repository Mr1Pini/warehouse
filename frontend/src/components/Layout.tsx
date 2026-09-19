import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import NotificationBell from "./NotificationBell";
import { useAuth } from "../context/AuthContext";

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-screen bg-surface">
      <Sidebar />

      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-end gap-3 border-b border-gray-200 bg-white px-6 shadow-sm">
          <NotificationBell />

          <span className="mx-1 h-6 w-px bg-gray-200" aria-hidden="true" />

          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-sm font-semibold text-accent">
              {user?.full_name?.charAt(0).toUpperCase() ?? "?"}
            </span>
            <span className="text-sm text-gray-700">
              {user?.full_name} <span className="text-gray-400">({user?.role})</span>
            </span>
          </div>

          <button
            onClick={logout}
            className="rounded-md px-3 py-1.5 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-100"
          >
            Вийти
          </button>
        </header>

        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
