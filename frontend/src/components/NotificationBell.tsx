import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { fetchNotifications, markNotificationRead } from "../api/notifications";
import type { Notification } from "../api/types";

export default function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<Notification[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  async function load() {
    try {
      const data = await fetchNotifications({ unread: true });
      setUnreadCount(data.unread_count);
      setItems(data.items.slice(0, 5));
    } catch {
      // мовчазний збій — дзвіночок не має ламати роботу з іншими сторінками
    }
  }

  // Layout не перемонтовується при переходах, тому лічильник оновлюємо на кожній
  // зміні маршруту і за таймером — інакше сповіщення від власних операцій (і від
  // інших користувачів) з'являлися б на дзвіночку лише після кліку по ньому.
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  useEffect(() => {
    const timer = setInterval(load, 30_000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  async function handleRead(id: string) {
    await markNotificationRead(id);
    await load();
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        onClick={() => {
          setIsOpen((open) => !open);
          if (!isOpen) load();
        }}
        className="relative rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
        aria-label={`Сповіщення${unreadCount > 0 ? `, непрочитаних: ${unreadCount}` : ""}`}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path
            d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-status-danger px-1 text-[10px] font-semibold text-white">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-lg border border-gray-200 bg-white shadow-lg">
          <div className="border-b border-gray-100 px-4 py-2 text-xs font-medium uppercase text-gray-500">
            Непрочитані сповіщення
          </div>

          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-gray-400">Немає нових сповіщень</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {items.map((item) => (
                <li key={item.id} className="px-4 py-3">
                  <p className="text-sm text-gray-900">{item.message}</p>
                  <button
                    onClick={() => handleRead(item.id)}
                    className="mt-1 text-xs font-medium text-accent hover:text-accent-hover"
                  >
                    Позначити прочитаним
                  </button>
                </li>
              ))}
            </ul>
          )}

          <Link
            to="/notifications"
            onClick={() => setIsOpen(false)}
            className="block border-t border-gray-100 px-4 py-2 text-center text-sm font-medium text-accent hover:bg-gray-50"
          >
            Усі сповіщення
          </Link>
        </div>
      )}
    </div>
  );
}
