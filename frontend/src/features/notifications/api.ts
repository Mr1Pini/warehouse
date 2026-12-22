import { useQuery } from "@tanstack/react-query";
import { http } from "../../shared/api/http";
import { queryKeys } from "../../shared/api/queryKeys";
import type { Notification, Paginated } from "../../shared/domain";

export interface NotificationsPage extends Paginated<Notification> {
  unread_count: number;
}

export async function fetchNotifications(filters: { unread?: boolean; page?: number }): Promise<NotificationsPage> {
  const { data } = await http.get<NotificationsPage>("/notifications", {
    params: { page: filters.page, unread: filters.unread ? "true" : undefined },
  });
  return data;
}

export async function markNotificationRead(id: string): Promise<void> {
  await http.patch(`/notifications/${id}/read`);
}

export async function markAllNotificationsRead(): Promise<void> {
  await http.patch("/notifications/read-all");
}

const UNREAD_POLL_INTERVAL_MS = 60_000;

export function useUnreadCount() {
  return useQuery({
    queryKey: [...queryKeys.notifications, "unread-count"],
    queryFn: () => fetchNotifications({ unread: true }),
    select: (page) => page.unread_count,
    refetchInterval: UNREAD_POLL_INTERVAL_MS,
  });
}

export function useNotifications(filters: { unread?: boolean; page?: number }) {
  return useQuery({
    queryKey: [...queryKeys.notifications, "list", filters],
    queryFn: () => fetchNotifications(filters),
    placeholderData: (previous) => previous,
  });
}
