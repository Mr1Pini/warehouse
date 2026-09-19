import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";

const PAGE_SIZE = 20;

const notificationInclude = {
  product: { select: { id: true, sku: true, name: true, quantity: true, min_threshold: true } },
} satisfies Prisma.NotificationInclude;

/**
 * Подієва генерація дефіцит-сповіщень (розділ 6.6): викликається в межах тієї ж
 * $transaction, що й операція, яка зменшила залишок. Друге сповіщення по тому
 * самому товару не створюється, поки попереднє не прочитане — захист від спаму.
 */
export async function checkAndNotifyDeficit(tx: Prisma.TransactionClient, productId: string) {
  const product = await tx.product.findUnique({ where: { id: productId } });
  if (!product || product.quantity > product.min_threshold) {
    return;
  }

  const unread = await tx.notification.findFirst({
    where: { product_id: productId, is_read: false },
    select: { id: true },
  });
  if (unread) {
    return;
  }

  await tx.notification.create({
    data: {
      product_id: productId,
      message: `Дефіцит: "${product.name}" (${product.sku}) — залишок ${product.quantity} при порозі ${product.min_threshold}`,
    },
  });
}

/**
 * Зворотний бік захисту від спаму: операція, яка підняла залишок вище порогу,
 * закриває відкрите сповіщення по товару. Завдяки цьому "непрочитане" означає
 * "дефіцит триває зараз", і наступне падіння нижче порогу знову сповістить —
 * інакше одне непрочитане сповіщення назавжди глушило б усі подальші сигнали
 * по цьому товару. Сам запис лишається в історії, знімається лише прапорець.
 */
export async function resolveDeficitIfRestocked(tx: Prisma.TransactionClient, productId: string) {
  const product = await tx.product.findUnique({ where: { id: productId } });
  if (!product || product.quantity <= product.min_threshold) {
    return;
  }

  await tx.notification.updateMany({
    where: { product_id: productId, is_read: false },
    data: { is_read: true },
  });
}

export interface NotificationQuery {
  unread?: string;
  page?: string;
}

export async function listNotifications(query: NotificationQuery) {
  const where: Prisma.NotificationWhereInput = {};
  if (query.unread === "true") {
    where.is_read = false;
  }

  const page = Math.max(1, Number(query.page) || 1);

  const [total, unread_count, notifications] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { is_read: false } }),
    prisma.notification.findMany({
      where,
      include: notificationInclude,
      orderBy: { created_at: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);

  return {
    items: notifications,
    total,
    unread_count,
    page,
    page_size: PAGE_SIZE,
    total_pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function markAsRead(id: string) {
  const notification = await prisma.notification.findUnique({ where: { id } });
  if (!notification) {
    throw new AppError(404, "Сповіщення не знайдено");
  }

  return prisma.notification.update({
    where: { id },
    data: { is_read: true },
    include: notificationInclude,
  });
}

export async function markAllAsRead() {
  const result = await prisma.notification.updateMany({
    where: { is_read: false },
    data: { is_read: true },
  });

  return { updated: result.count };
}
