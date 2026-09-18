import { apiClient } from "./client";
import type { Notification, NotificationListResponse } from "./types";

export async function fetchNotifications(
  params: { unread?: boolean; page?: number } = {},
): Promise<NotificationListResponse> {
  const { data } = await apiClient.get<NotificationListResponse>("/notifications", {
    params: { ...(params.unread ? { unread: "true" } : {}), ...(params.page ? { page: params.page } : {}) },
  });
  return data;
}

export async function markNotificationRead(id: string): Promise<Notification> {
  const { data } = await apiClient.patch<Notification>(`/notifications/${id}/read`);
  return data;
}

export async function markAllNotificationsRead(): Promise<{ updated: number }> {
  const { data } = await apiClient.patch<{ updated: number }>("/notifications/read-all");
  return data;
}
