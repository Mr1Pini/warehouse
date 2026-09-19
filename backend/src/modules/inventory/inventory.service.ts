import { Prisma, TransactionType } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { parseDateBoundary } from "../../lib/dates";
import { AppError } from "../../middleware/errorHandler";
import {
  checkAndNotifyDeficit,
  resolveDeficitIfRestocked,
} from "../notifications/notifications.service";
import { CreateCheckInput } from "./inventory.schema";

const PAGE_SIZE = 20;

const ADJUSTMENT_REASON = "Розбіжність при інвентаризації";

const checkInclude = {
  product: { select: { id: true, sku: true, name: true, category: true } },
  user: { select: { id: true, full_name: true } },
  transaction: { select: { id: true, type: true, created_at: true } },
} satisfies Prisma.InventoryCheckInclude;

export async function getExpectedQuantity(productId: string) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, sku: true, name: true, quantity: true },
  });

  if (!product) {
    throw new AppError(404, "Товар не знайдено");
  }

  // expected_qty — це Product.quantity на момент початку перевірки (розділ 4.1)
  return { product_id: product.id, sku: product.sku, name: product.name, expected_qty: product.quantity };
}

export async function createCheck(userId: string, input: CreateCheckInput) {
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({ where: { id: input.product_id } });
    if (!product) {
      throw new AppError(400, "Товар не знайдено");
    }

    const expected_qty = product.quantity;
    const difference = input.actual_qty - expected_qty;

    let transaction_id: string | null = null;

    // Transaction створюється лише за наявності розбіжності (розділ 4.1)
    if (difference !== 0) {
      const adjustment = await tx.transaction.create({
        data: {
          user_id: userId,
          type: TransactionType.ADJUSTMENT,
          reason: ADJUSTMENT_REASON,
          items: {
            create: [
              {
                product_id: product.id,
                // ADJUSTMENT застосовує до Product.quantity саме actual_qty (розділ 4.1)
                quantity: input.actual_qty,
                price: product.purchase_price,
              },
            ],
          },
        },
      });
      transaction_id = adjustment.id;

      // Умовне оновлення (розділ 7): якщо залишок змінився після зчитування
      // expected_qty, перевірка вважається застарілою і вся операція відкочується.
      const result = await tx.product.updateMany({
        where: { id: product.id, quantity: expected_qty },
        data: { quantity: input.actual_qty },
      });

      if (result.count === 0) {
        throw new AppError(
          409,
          "Залишок товару змінився під час інвентаризації — повторіть перевірку",
        );
      }

      if (difference < 0) {
        await checkAndNotifyDeficit(tx, product.id);
      } else {
        await resolveDeficitIfRestocked(tx, product.id);
      }
    }

    return tx.inventoryCheck.create({
      data: {
        product_id: product.id,
        user_id: userId,
        expected_qty,
        actual_qty: input.actual_qty,
        difference,
        transaction_id,
      },
      include: checkInclude,
    });
  });
}

export interface CheckQuery {
  search?: string;
  from?: string;
  to?: string;
  page?: string;
}

export async function listChecks(query: CheckQuery) {
  const where: Prisma.InventoryCheckWhereInput = {};

  if (query.search) {
    where.product = {
      OR: [
        { sku: { contains: query.search, mode: "insensitive" } },
        { name: { contains: query.search, mode: "insensitive" } },
      ],
    };
  }

  if (query.from || query.to) {
    where.created_at = {
      ...(query.from ? { gte: parseDateBoundary(query.from, false) } : {}),
      ...(query.to ? { lte: parseDateBoundary(query.to, true) } : {}),
    };
  }

  const page = Math.max(1, Number(query.page) || 1);

  const [total, checks] = await Promise.all([
    prisma.inventoryCheck.count({ where }),
    prisma.inventoryCheck.findMany({
      where,
      include: checkInclude,
      orderBy: { created_at: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);

  return {
    items: checks,
    total,
    page,
    page_size: PAGE_SIZE,
    total_pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}
