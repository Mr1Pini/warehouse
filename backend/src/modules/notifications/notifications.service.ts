import { Notification, NotificationKind, Prisma, Unit } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { pageWindow, paginate, parsePage } from "../../lib/pagination";
import { BUSINESS_TIME_ZONE, DAY_MS } from "../../lib/dates";
import { formatQuantity } from "../../lib/quantities";
import { sendTelegramMessage } from "../../lib/telegram";
import { AppError } from "../../middleware/errorHandler";

export const EXPIRY_WARNING_DAYS = 3;

const notificationInclude = {
  product: {
    select: { id: true, sku: true, name: true, unit: true, quantity: true, min_threshold: true, par_level: true },
  },
  batch: { select: { id: true, remaining_qty: true, expires_at: true } },
} satisfies Prisma.NotificationInclude;

const expiryDateFormatter = new Intl.DateTimeFormat("uk-UA", { timeZone: BUSINESS_TIME_ZONE });

export async function syncDeficitState(tx: Prisma.TransactionClient, productIds: string[]): Promise<Notification[]> {
  const products = await tx.product.findMany({ where: { id: { in: productIds } } });
  const isInDeficit = (product: (typeof products)[number]) => product.quantity.lessThanOrEqualTo(product.min_threshold);
  const inDeficit = products.filter((product) => isInDeficit(product));
  const recoveredIds = products.filter((product) => !isInDeficit(product)).map((product) => product.id);

  if (recoveredIds.length > 0) {
    await tx.notification.updateMany({
      where: { product_id: { in: recoveredIds }, kind: NotificationKind.DEFICIT, is_read: false },
      data: { is_read: true },
    });
  }
  if (inDeficit.length === 0) {
    return [];
  }

  const unread = await tx.notification.findMany({
    where: { product_id: { in: inDeficit.map((product) => product.id) }, kind: NotificationKind.DEFICIT, is_read: false },
    select: { product_id: true },
  });
  const alreadyNotified = new Set(unread.map((notification) => notification.product_id));
  const toNotify = inDeficit.filter((product) => !alreadyNotified.has(product.id));
  if (toNotify.length === 0) {
    return [];
  }

  return tx.notification.createManyAndReturn({
    data: toNotify.map((product) => ({
      product_id: product.id,
      message: `Закінчується "${product.name}": залишок ${formatQuantity(product.quantity, product.unit)}, поріг ${formatQuantity(product.min_threshold, product.unit)}`,
    })),
  });
}

const alertTitles: Record<NotificationKind, string> = {
  DEFICIT: "потрібна закупівля",
  EXPIRY: "спливає термін придатності",
};

export async function dispatchAlerts(notifications: Notification[]) {
  for (const kind of Object.values(NotificationKind)) {
    const lines = notifications.filter((notification) => notification.kind === kind).map((notification) => `• ${notification.message}`);
    if (lines.length > 0) {
      await sendTelegramMessage(`Tiger Tea: ${alertTitles[kind]}\n${lines.join("\n")}`);
    }
  }
}

interface ExpiringBatch {
  remaining_qty: Prisma.Decimal;
  expires_at: Date;
  product: { name: string; unit: Unit };
}

function expiryMessage(batch: ExpiringBatch, now: Date) {
  const amount = formatQuantity(batch.remaining_qty, batch.product.unit);
  const date = expiryDateFormatter.format(batch.expires_at);
  return batch.expires_at < now
    ? `Прострочено "${batch.product.name}": ${amount}, термін до ${date}. Спишіть партію`
    : `Спливає термін "${batch.product.name}": ${amount} до ${date}`;
}

export async function syncExpiryNotifications(now = new Date()): Promise<Notification[]> {
  const horizon = new Date(now.getTime() + EXPIRY_WARNING_DAYS * DAY_MS);
  const batches = await prisma.stockBatch.findMany({
    where: {
      remaining_qty: { gt: 0 },
      expires_at: { lte: horizon },
      notifications: { none: { kind: NotificationKind.EXPIRY } },
    },
    include: { product: { select: { name: true, unit: true } } },
    orderBy: { expires_at: "asc" },
  });

  const created = await prisma.notification.createManyAndReturn({
    data: batches.flatMap(({ expires_at, ...batch }) =>
      expires_at
        ? [
            {
              kind: NotificationKind.EXPIRY,
              product_id: batch.product_id,
              batch_id: batch.id,
              message: expiryMessage({ ...batch, expires_at }, now),
            },
          ]
        : [],
    ),
  });

  await closeSpentExpiryNotifications(prisma);

  return created;
}

export function closeSpentExpiryNotifications(client: Prisma.TransactionClient, productIds?: string[]) {
  return client.notification.updateMany({
    where: {
      kind: NotificationKind.EXPIRY,
      is_read: false,
      batch: { remaining_qty: { lte: 0 } },
      ...(productIds ? { product_id: { in: productIds } } : {}),
    },
    data: { is_read: true },
  });
}

const EXPIRY_CHECK_INTERVAL_MS = 30 * 60 * 1000;

export function startExpiryWatcher() {
  const check = async () => {
    try {
      await dispatchAlerts(await syncExpiryNotifications());
    } catch (error) {
      console.error("Не вдалося перевірити терміни придатності", error);
    }
  };
  void check();
  return setInterval(() => void check(), EXPIRY_CHECK_INTERVAL_MS);
}

export async function listNotifications(query: { unread?: string; page?: string }) {
  const where: Prisma.NotificationWhereInput = query.unread === "true" ? { is_read: false } : {};
  const page = parsePage(query.page);

  const [total, unreadCount, notifications] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { is_read: false } }),
    prisma.notification.findMany({ where, include: notificationInclude, orderBy: { created_at: "desc" }, ...pageWindow(page) }),
  ]);

  return { ...paginate(notifications, total, page), unread_count: unreadCount };
}

export async function markAsRead(id: string) {
  const notification = await prisma.notification.findUnique({ where: { id }, select: { id: true } });
  if (!notification) {
    throw new AppError(404, "Сповіщення не знайдено");
  }

  return prisma.notification.update({ where: { id }, data: { is_read: true }, include: notificationInclude });
}

export async function markAllAsRead() {
  const result = await prisma.notification.updateMany({ where: { is_read: false }, data: { is_read: true } });
  return { updated: result.count };
}
