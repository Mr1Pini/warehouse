import { NextFunction, Request, Response } from "express";
import * as notificationsService from "./notifications.service";

export async function listNotificationsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const asString = (value: unknown) => (typeof value === "string" ? value : undefined);
    const result = await notificationsService.listNotifications({
      unread: asString(req.query.unread),
      page: asString(req.query.page),
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function markReadHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const notification = await notificationsService.markAsRead(req.params.id);
    res.status(200).json(notification);
  } catch (err) {
    next(err);
  }
}

export async function markAllReadHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await notificationsService.markAllAsRead();
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
