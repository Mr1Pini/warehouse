import { Notification, Prisma, Product, TransactionType } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { PeriodQuery, dateRangeFilter } from "../../lib/dates";
import { parseChoice } from "../../lib/http";
import { pageWindow, paginate, parsePage } from "../../lib/pagination";
import { ZERO, assertUnitAllowsQuantity, formatQuantity, toDecimal, withLineTotals } from "../../lib/quantities";
import { AppError } from "../../middleware/errorHandler";
import { closeSpentExpiryNotifications, dispatchAlerts, syncDeficitState } from "../notifications";
import { ensureSupplierExists } from "../suppliers";
import { addBatch, consumeBatches } from "./stock-batches";
import { CreateIncomingInput, CreateWriteOffInput } from "./transactions.schema";

const MAX_RATING = 100;
const RATING_DECIMALS = 1;

const detailInclude = {
  user: { select: { id: true, full_name: true } },
  supplier: { select: { id: true, name: true } },
  purchase_order: { select: { id: true } },
  sale: { select: { id: true } },
  inventory_session: { select: { id: true } },
  items: {
    include: { product: { select: { id: true, sku: true, name: true, category: true, unit: true } } },
    orderBy: { product: { name: "asc" } },
  },
} satisfies Prisma.TransactionInclude;

type TransactionRecord = Prisma.TransactionGetPayload<{ include: typeof detailInclude }>;

export function presentTransaction(transaction: TransactionRecord) {
  return { ...transaction, ...withLineTotals(transaction.items) };
}

export interface StockLine {
  product_id: string;
  quantity: Prisma.Decimal;
  ordered_quantity?: Prisma.Decimal;
  price?: Prisma.Decimal;
  expires_on?: string;
}

export interface StockTransactionParams {
  type: TransactionType;
  user_id: string;
  supplier_id?: string;
  purchase_order_id?: number;
  reason?: string;
  lines: StockLine[];
}

export interface StockTransactionResult {
  transaction: TransactionRecord;
  notifications: Notification[];
}

export function signedDelta(type: TransactionType, quantity: Prisma.Decimal): Prisma.Decimal {
  if (type === TransactionType.INCOMING || type === TransactionType.ADJUSTMENT) {
    return quantity;
  }
  return quantity.negated();
}

async function applyDelta(tx: Prisma.TransactionClient, product: Product, delta: Prisma.Decimal) {
  if (delta.greaterThanOrEqualTo(ZERO)) {
    await tx.product.update({ where: { id: product.id }, data: { quantity: { increment: delta } } });
    return;
  }

  const needed = delta.negated();
  const result = await tx.product.updateMany({
    where: { id: product.id, quantity: { gte: needed } },
    data: { quantity: { decrement: needed } },
  });

  if (result.count === 0) {
    const current = await tx.product.findUniqueOrThrow({ where: { id: product.id }, select: { quantity: true } });
    throw new AppError(
      409,
      `Недостатньо "${product.name}": є ${formatQuantity(current.quantity, product.unit)}, потрібно ${formatQuantity(needed, product.unit)}`,
    );
  }
}

function byProduct<T>(values: Map<string, T>, line: StockLine): T {
  const value = values.get(line.product_id);
  if (value === undefined) {
    throw new AppError(400, "Одна з вказаних позицій не існує");
  }
  return value;
}

async function loadLineProducts(tx: Prisma.TransactionClient, params: StockTransactionParams): Promise<Map<string, Product>> {
  const products = await tx.product.findMany({ where: { id: { in: params.lines.map((line) => line.product_id) } } });
  const productsById = new Map(products.map((product) => [product.id, product]));

  for (const line of params.lines) {
    const product = byProduct(productsById, line);
    if (!product.is_active && params.type !== TransactionType.ADJUSTMENT) {
      throw new AppError(400, `Позиція "${product.name}" неактивна`);
    }
    assertUnitAllowsQuantity(product, line.quantity.abs());
    if (line.ordered_quantity) {
      assertUnitAllowsQuantity(product, line.ordered_quantity);
    }
  }
  return productsById;
}

interface LedgerEntry {
  product: Product;
  line: StockLine;
  transactionItemId: string;
}

async function moveStock(tx: Prisma.TransactionClient, type: TransactionType, { product, line, transactionItemId }: LedgerEntry) {
  const delta = signedDelta(type, line.quantity);
  await applyDelta(tx, product, delta);
  if (delta.greaterThan(ZERO)) {
    await addBatch(tx, { product, quantity: delta, transactionItemId, expiresOn: line.expires_on });
    return;
  }
  if (delta.lessThan(ZERO)) {
    await consumeBatches(tx, product.id, delta.negated());
  }
}

async function recordPurchase(tx: Prisma.TransactionClient, params: StockTransactionParams) {
  for (const line of params.lines) {
    if (line.price && line.quantity.greaterThan(ZERO)) {
      await tx.product.update({ where: { id: line.product_id }, data: { purchase_price: line.price } });
    }
  }
  if (params.supplier_id) {
    await recalculateSupplierRating(tx, params.supplier_id);
  }
}

export async function recordStockTransaction(
  tx: Prisma.TransactionClient,
  params: StockTransactionParams,
): Promise<StockTransactionResult> {
  const productsById = await loadLineProducts(tx, params);
  if (params.supplier_id) {
    await ensureSupplierExists(tx, params.supplier_id);
  }

  const created = await tx.transaction.create({
    data: {
      user_id: params.user_id,
      type: params.type,
      supplier_id: params.supplier_id ?? null,
      purchase_order_id: params.purchase_order_id ?? null,
      reason: params.reason ?? null,
      items: {
        create: params.lines.map((line) => ({
          product_id: line.product_id,
          quantity: line.quantity,
          ordered_quantity: line.ordered_quantity ?? null,
          price: line.price ?? byProduct(productsById, line).purchase_price,
        })),
      },
    },
    select: { id: true, items: { select: { id: true, product_id: true } } },
  });

  const itemIdByProduct = new Map(created.items.map((item) => [item.product_id, item.id]));
  for (const line of params.lines) {
    await moveStock(tx, params.type, {
      product: byProduct(productsById, line),
      line,
      transactionItemId: byProduct(itemIdByProduct, line),
    });
  }

  if (params.type === TransactionType.INCOMING) {
    await recordPurchase(tx, params);
  }

  const productIds = [...productsById.keys()];
  await closeSpentExpiryNotifications(tx, productIds);
  const notifications = await syncDeficitState(tx, productIds);
  const transaction = await tx.transaction.findUniqueOrThrow({ where: { id: created.id }, include: detailInclude });

  return { transaction, notifications };
}

export async function runStockOperation<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<{ result: T; notifications: Notification[] }>,
): Promise<T> {
  const { result, notifications } = await prisma.$transaction(operation);
  await dispatchAlerts(notifications);
  return result;
}

async function recalculateSupplierRating(tx: Prisma.TransactionClient, supplierId: string) {
  const totals = await tx.transactionItem.aggregate({
    where: {
      ordered_quantity: { not: null },
      transaction: { type: TransactionType.INCOMING, supplier_id: supplierId },
    },
    _sum: { quantity: true, ordered_quantity: true },
  });

  const ordered = totals._sum.ordered_quantity ?? ZERO;
  const received = totals._sum.quantity ?? ZERO;
  const rating = ordered.greaterThan(ZERO)
    ? Prisma.Decimal.min(received.div(ordered).mul(MAX_RATING), MAX_RATING).toDecimalPlaces(RATING_DECIMALS).toNumber()
    : null;

  await tx.supplier.update({ where: { id: supplierId }, data: { rating } });
}

function toIncomingLines(items: CreateIncomingInput["items"]): StockLine[] {
  return items.map((item) => ({
    product_id: item.product_id,
    quantity: toDecimal(item.quantity),
    ordered_quantity: toDecimal(item.ordered_quantity),
    price: item.price === undefined ? undefined : new Prisma.Decimal(item.price),
    expires_on: item.expires_on,
  }));
}

async function createDocument(params: StockTransactionParams) {
  return runStockOperation(async (tx) => {
    const { transaction, notifications } = await recordStockTransaction(tx, params);
    return { result: presentTransaction(transaction), notifications };
  });
}

export async function createIncoming(userId: string, input: CreateIncomingInput) {
  return createDocument({
    type: TransactionType.INCOMING,
    user_id: userId,
    supplier_id: input.supplier_id,
    lines: toIncomingLines(input.items),
  });
}

export async function createWriteOff(userId: string, input: CreateWriteOffInput) {
  return createDocument({
    type: TransactionType.WRITE_OFF,
    user_id: userId,
    reason: input.reason,
    lines: input.items.map((item) => ({ product_id: item.product_id, quantity: toDecimal(item.quantity) })),
  });
}

export interface TransactionQuery extends PeriodQuery {
  type?: string;
  search?: string;
  product_id?: string;
  user_id?: string;
  page?: string;
}

function searchFilter(search: string): Prisma.TransactionWhereInput {
  const contains = { contains: search, mode: Prisma.QueryMode.insensitive };
  return {
    OR: [
      { supplier: { name: contains } },
      { reason: contains },
      { items: { some: { product: { name: contains } } } },
    ],
  };
}

export async function listTransactions(query: TransactionQuery) {
  const where: Prisma.TransactionWhereInput = {
    created_at: dateRangeFilter(query),
    type: parseChoice(Object.values(TransactionType), query.type, "Невідомий тип операції"),
    user_id: query.user_id,
    ...(query.search ? searchFilter(query.search) : {}),
    ...(query.product_id ? { items: { some: { product_id: query.product_id } } } : {}),
  };
  const page = parsePage(query.page);

  const [total, transactions] = await Promise.all([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({ where, include: detailInclude, orderBy: { created_at: "desc" }, ...pageWindow(page) }),
  ]);

  return paginate(transactions.map(presentTransaction), total, page);
}

export async function getTransactionById(id: string) {
  const transaction = await prisma.transaction.findUnique({ where: { id }, include: detailInclude });
  if (!transaction) {
    throw new AppError(404, "Документ не знайдено");
  }
  return presentTransaction(transaction);
}
