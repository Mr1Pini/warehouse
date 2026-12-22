import { asString, asyncHandler } from "../../lib/http";
import * as notificationsService from "./notifications.service";

export const listNotificationsHandler = asyncHandler(async (req, res) => {
  res.status(200).json(
    await notificationsService.listNotifications({
      unread: asString(req.query.unread),
      page: asString(req.query.page),
    }),
  );
});

export const markReadHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await notificationsService.markAsRead(req.params.id));
});

export const markAllReadHandler = asyncHandler(async (_req, res) => {
  res.status(200).json(await notificationsService.markAllAsRead());
});
