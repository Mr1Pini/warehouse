import { useEffect, useState } from "react";
import { extractErrorMessage } from "../api/errors";
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../api/notifications";
import type { Notification } from "../api/types";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("uk-UA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Notifications() {
  const [items, setItems] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchNotifications({ unread: unreadOnly, page });
      setItems(data.items);
      setUnreadCount(data.unread_count);
      setTotal(data.total);
      setTotalPages(data.total_pages);
    } catch (err) {
      setError(extractErrorMessage(err, "Не вдалося завантажити сповіщення"));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, unreadOnly]);

  async function handleRead(id: string) {
    try {
      await markNotificationRead(id);
      await load();
    } catch (err) {
      setError(extractErrorMessage(err, "Не вдалося позначити сповіщення"));
    }
  }

  async function handleReadAll() {
    try {
      await markAllNotificationsRead();
      await load();
    } catch (err) {
      setError(extractErrorMessage(err, "Не вдалося позначити сповіщення"));
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-gray-900">
          Сповіщення
          {unreadCount > 0 && (
            <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-sm font-medium text-status-danger">
              {unreadCount} непрочитаних
            </span>
          )}
        </h1>

        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => {
                setUnreadOnly(e.target.checked);
                setPage(1);
              }}
              className="rounded border-gray-300 text-accent focus:ring-accent"
            />
            Лише непрочитані
          </label>

          <button
            onClick={handleReadAll}
            disabled={unreadCount === 0}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
          >
            Позначити все прочитаним
          </button>
        </div>
      </div>

      {error && <p className="mb-4 text-sm text-status-danger">{error}</p>}

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs font-medium uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Дата</th>
              <th className="px-4 py-3">Повідомлення</th>
              <th className="px-4 py-3 text-right">Залишок / поріг</th>
              <th className="px-4 py-3 text-right">Дія</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {isLoading && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-gray-400">
                  Завантаження...
                </td>
              </tr>
            )}
            {!isLoading && items.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-gray-400">
                  Сповіщень немає
                </td>
              </tr>
            )}
            {items.map((item) => (
              <tr key={item.id} className={item.is_read ? "" : "bg-red-50/40"}>
                <td className="px-4 py-3 whitespace-nowrap text-gray-600">{formatDate(item.created_at)}</td>
                <td className="px-4 py-3 text-gray-900">
                  {!item.is_read && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-status-danger" />}
                  {item.message}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-gray-600">
                  {item.product.quantity} / {item.product.min_threshold}
                </td>
                <td className="px-4 py-3 text-right">
                  {item.is_read ? (
                    <span className="text-xs text-gray-400">прочитано</span>
                  ) : (
                    <button
                      onClick={() => handleRead(item.id)}
                      className="text-sm font-medium text-accent hover:text-accent-hover"
                    >
                      Позначити прочитаним
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-gray-500">
        <span>Усього: {total}</span>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="rounded-md border border-gray-300 px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
          >
            Назад
          </button>
          <span>
            {page} / {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="rounded-md border border-gray-300 px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
          >
            Далі
          </button>
        </div>
      </div>
    </div>
  );
}
