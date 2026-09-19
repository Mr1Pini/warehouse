import { Prisma, TransactionType } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { parseDateBoundary } from "../../lib/dates";
import { AppError } from "../../middleware/errorHandler";
import {
  checkAndNotifyDeficit,
  resolveDeficitIfRestocked,
} from "../notifications/notifications.service";
import {
  CreateIncomingInput,
  CreateOutgoingInput,
  CreateWriteOffInput,
} from "./transactions.schema";

const PAGE_SIZE = 20;

const detailInclude = {
  user: { select: { id: true, full_name: true, email: true } },
  supplier: { select: { id: true, name: true } },
  items: {
    include: {
      product: { select: { id: true, sku: true, name: true, category: true } },
    },
  },
} satisfies Prisma.TransactionInclude;

type TransactionDetail = Prisma.TransactionGetPayload<{ include: typeof detailInclude }>;

// Гроші зберігаються як Prisma.Decimal — на виході з API конвертуємо в number явно
function serialize(transaction: TransactionDetail) {
  const items = transaction.items.map((item) => ({
    ...item,
    price: Number(item.price),
    total: Number(item.price) * item.quantity,
  }));

  return {
    ...transaction,
    items,
    total_amount: items.reduce((sum, item) => sum + item.total, 0),
  };
}

interface ItemInput {
  product_id: string;
  ordered_quantity?: number;
  quantity: number;
  price?: number;
}

interface CreateParams {
  type: TransactionType;
  user_id: string;
  supplier_id?: string;
  client_name?: string;
  reason?: string;
  items: ItemInput[];
}

async function createStockTransaction(params: CreateParams) {
  const productIds = params.items.map((item) => item.product_id);

  return prisma.$transaction(async (tx) => {
    const products = await tx.product.findMany({ where: { id: { in: productIds } } });
    const productsById = new Map(products.map((product) => [product.id, product]));

    for (const id of productIds) {
      if (!productsById.has(id)) {
        throw new AppError(400, "Один із вказаних товарів не існує");
      }
    }

    if (params.supplier_id) {
      const supplier = await tx.supplier.findUnique({ where: { id: params.supplier_id } });
      if (!supplier) {
        throw new AppError(400, "Вказаного постачальника не існує");
      }
    }

    const transaction = await tx.transaction.create({
      data: {
        user_id: params.user_id,
        type: params.type,
        supplier_id: params.supplier_id ?? null,
        client_name: params.client_name ?? null,
        reason: params.reason ?? null,
        items: {
          create: params.items.map((item) => {
            const product = productsById.get(item.product_id)!;
            // Знімок ціни: явно передана або дефолт із картки товару (розділ 4.1)
            const fallbackPrice =
              params.type === TransactionType.OUTGOING ? product.selling_price : product.purchase_price;

            return {
              product_id: item.product_id,
              ordered_quantity: item.ordered_quantity ?? null,
              quantity: item.quantity,
              price: item.price ?? fallbackPrice,
            };
          }),
        },
      },
    });

    for (const item of params.items) {
      if (params.type === TransactionType.INCOMING) {
        await tx.product.update({
          where: { id: item.product_id },
          data: { quantity: { increment: item.quantity } },
        });
      } else {
        // Перевірка достатності й зміна — в одній інструкції БД (розділ 7):
        // без проміжного "прочитати → перевірити → записати", тому гонка станів неможлива.
        const result = await tx.product.updateMany({
          where: { id: item.product_id, quantity: { gte: item.quantity } },
          data: { quantity: { decrement: item.quantity } },
        });

        if (result.count === 0) {
          const product = productsById.get(item.product_id)!;
          throw new AppError(
            400,
            `Недостатньо залишку: "${product.name}" (у наявності ${product.quantity}, потрібно ${item.quantity})`,
          );
        }
      }
    }

    if (params.type === TransactionType.INCOMING && params.supplier_id) {
      await recalculateSupplierRating(tx, params.supplier_id);
    }

    // Стан дефіциту оновлюється в тій самій транзакції: прихід закриває відкрите
    // сповіщення, зменшення залишку — створює нове за потреби.
    for (const item of params.items) {
      if (params.type === TransactionType.INCOMING) {
        await resolveDeficitIfRestocked(tx, item.product_id);
      } else {
        await checkAndNotifyDeficit(tx, item.product_id);
      }
    }

    const created = await tx.transaction.findUniqueOrThrow({
      where: { id: transaction.id },
      include: detailInclude,
    });

    return serialize(created);
  });
}

// rating = SUM(quantity) / SUM(ordered_quantity) * 100 по всіх INCOMING цього постачальника
// (розділ 4.1). Кешується в колонку, щоб не агрегувати при кожному перегляді.
async function recalculateSupplierRating(tx: Prisma.TransactionClient, supplierId: string) {
  const totals = await tx.transactionItem.aggregate({
    where: {
      ordered_quantity: { not: null },
      transaction: { type: TransactionType.INCOMING, supplier_id: supplierId },
    },
    _sum: { quantity: true, ordered_quantity: true },
  });

  const ordered = totals._sum.ordered_quantity ?? 0;
  const received = totals._sum.quantity ?? 0;

  await tx.supplier.update({
    where: { id: supplierId },
    data: { rating: ordered > 0 ? (received / ordered) * 100 : null },
  });
}

export async function createIncoming(userId: string, input: CreateIncomingInput) {
  return createStockTransaction({
    type: TransactionType.INCOMING,
    user_id: userId,
    supplier_id: input.supplier_id,
    items: input.items,
  });
}

export async function createOutgoing(userId: string, input: CreateOutgoingInput) {
  return createStockTransaction({
    type: TransactionType.OUTGOING,
    user_id: userId,
    client_name: input.client_name,
    items: input.items,
  });
}

export async function createWriteOff(userId: string, input: CreateWriteOffInput) {
  return createStockTransaction({
    type: TransactionType.WRITE_OFF,
    user_id: userId,
    reason: input.reason,
    items: input.items,
  });
}

export interface TransactionQuery {
  from?: string;
  to?: string;
  type?: string;
  search?: string;
  product_id?: string;
  page?: string;
}

export async function listTransactions(query: TransactionQuery) {
  const where: Prisma.TransactionWhereInput = {};

  if (query.type) {
    if (!Object.values(TransactionType).includes(query.type as TransactionType)) {
      throw new AppError(400, "Невідомий тип операції");
    }
    where.type = query.type as TransactionType;
  }

  if (query.from || query.to) {
    where.created_at = {
      ...(query.from ? { gte: parseDateBoundary(query.from, false) } : {}),
      ...(query.to ? { lte: parseDateBoundary(query.to, true) } : {}),
    };
  }

  // Пошук за контрагентом: постачальник (INCOMING), клієнт (OUTGOING) або причина (WRITE_OFF/ADJUSTMENT)
  if (query.search) {
    where.OR = [
      { supplier: { name: { contains: query.search, mode: "insensitive" } } },
      { client_name: { contains: query.search, mode: "insensitive" } },
      { reason: { contains: query.search, mode: "insensitive" } },
    ];
  }

  if (query.product_id) {
    where.items = { some: { product_id: query.product_id } };
  }

  const page = Math.max(1, Number(query.page) || 1);

  const [total, transactions] = await Promise.all([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({
      where,
      include: detailInclude,
      orderBy: { created_at: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);

  return {
    items: transactions.map(serialize),
    total,
    page,
    page_size: PAGE_SIZE,
    total_pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getTransactionById(id: string) {
  const transaction = await prisma.transaction.findUnique({ where: { id }, include: detailInclude });
  if (!transaction) {
    throw new AppError(404, "Накладну не знайдено");
  }

  const serialized = serialize(transaction);

  // ADJUSTMENT не зберігає expected_qty на собі — воно живе на InventoryCheck,
  // що лінкується назад через transaction_id. Підтягуємо для показу на накладній.
  if (transaction.type === TransactionType.ADJUSTMENT) {
    const check = await prisma.inventoryCheck.findUnique({ where: { transaction_id: id } });
    if (check) {
      return {
        ...serialized,
        inventory_check: {
          expected_qty: check.expected_qty,
          actual_qty: check.actual_qty,
          difference: check.difference,
        },
      };
    }
  }

  return { ...serialized, inventory_check: null };
}
