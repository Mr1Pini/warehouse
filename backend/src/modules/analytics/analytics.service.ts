import { TransactionType } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { parseDateBoundary } from "../../lib/dates";
import { AppError } from "../../middleware/errorHandler";

const DAY_MS = 24 * 60 * 60 * 1000;

function buildRange(from?: string, to?: string) {
  if (!from && !to) return undefined;
  return {
    ...(from ? { gte: parseDateBoundary(from, false) } : {}),
    ...(to ? { lte: parseDateBoundary(to, true) } : {}),
  };
}

/** Топ товарів за оборотом: SUM(quantity × price) по OUTGOING-позиціях періоду. */
export async function getTopProducts(query: { from?: string; to?: string; limit?: string }) {
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));

  const items = await prisma.transactionItem.findMany({
    where: {
      transaction: { type: TransactionType.OUTGOING, created_at: buildRange(query.from, query.to) },
    },
    select: {
      quantity: true,
      price: true,
      product: { select: { id: true, sku: true, name: true, category: true } },
    },
  });

  const byProduct = new Map<
    string,
    { id: string; sku: string; name: string; category: string; units_sold: number; revenue: number }
  >();

  for (const item of items) {
    const current = byProduct.get(item.product.id) ?? {
      ...item.product,
      units_sold: 0,
      revenue: 0,
    };
    current.units_sold += item.quantity;
    current.revenue += Number(item.price) * item.quantity;
    byProduct.set(item.product.id, current);
  }

  return [...byProduct.values()].sort((a, b) => b.revenue - a.revenue).slice(0, limit);
}

/** Товари без жодного продажу за останні N днів (неліквід). */
export async function getStaleProducts(query: { days?: string }) {
  const days = Math.max(1, Number(query.days) || 30);
  const since = new Date(Date.now() - days * DAY_MS);

  const soldItems = await prisma.transactionItem.findMany({
    where: { transaction: { type: TransactionType.OUTGOING } },
    select: { product_id: true, transaction: { select: { created_at: true } } },
  });

  const lastSaleByProduct = new Map<string, Date>();
  for (const item of soldItems) {
    const previous = lastSaleByProduct.get(item.product_id);
    if (!previous || item.transaction.created_at > previous) {
      lastSaleByProduct.set(item.product_id, item.transaction.created_at);
    }
  }

  const products = await prisma.product.findMany({
    where: { is_active: true },
    select: { id: true, sku: true, name: true, category: true, quantity: true, purchase_price: true },
    orderBy: { name: "asc" },
  });

  return {
    days,
    items: products
      .filter((product) => {
        const lastSale = lastSaleByProduct.get(product.id);
        return !lastSale || lastSale < since;
      })
      .map((product) => {
        const lastSale = lastSaleByProduct.get(product.id) ?? null;
        return {
          id: product.id,
          sku: product.sku,
          name: product.name,
          category: product.category,
          quantity: product.quantity,
          stock_value: Number(product.purchase_price) * product.quantity,
          last_sale_at: lastSale,
          days_without_sale: lastSale
            ? Math.floor((Date.now() - lastSale.getTime()) / DAY_MS)
            : null,
        };
      }),
  };
}

function bucketKey(date: Date, groupBy: "day" | "week"): string {
  const copy = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  if (groupBy === "week") {
    // ISO-тиждень: зсуваємо до понеділка (getUTCDay(): 0 = неділя)
    const weekday = (copy.getUTCDay() + 6) % 7;
    copy.setUTCDate(copy.getUTCDate() - weekday);
  }
  return copy.toISOString().slice(0, 10);
}

/**
 * Динаміка по днях/тижнях для одного типу транзакцій. Порожні періоди
 * заповнюються нулями. Той самий рушій обслуговує і продажі (OUTGOING —
 * "Динаміка продажів"), і закупівлі (INCOMING — "Динаміка витрат"): поля
 * revenue/total_revenue в обох випадках означають "сума quantity × price
 * по позиціях цього типу", просто фронтенд підписує їх по-різному.
 */
async function getTransactionTrend(
  type: TransactionType,
  query: { from?: string; to?: string; groupBy?: string },
) {
  const groupBy = query.groupBy === "week" ? "week" : "day";
  if (query.groupBy && query.groupBy !== "day" && query.groupBy !== "week") {
    throw new AppError(400, "groupBy має бути day або week");
  }

  const to = query.to ? parseDateBoundary(query.to, true) : new Date();
  const from = query.from ? parseDateBoundary(query.from, false) : new Date(to.getTime() - 29 * DAY_MS);

  const items = await prisma.transactionItem.findMany({
    where: {
      transaction: { type, created_at: { gte: from, lte: to } },
    },
    select: {
      quantity: true,
      price: true,
      transaction_id: true,
      transaction: { select: { created_at: true } },
    },
  });

  const buckets = new Map<string, { revenue: number; units: number; orders: Set<string> }>();

  for (
    let cursor = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
    cursor <= to;
    cursor = new Date(cursor.getTime() + DAY_MS)
  ) {
    const key = bucketKey(cursor, groupBy);
    if (!buckets.has(key)) {
      buckets.set(key, { revenue: 0, units: 0, orders: new Set() });
    }
  }

  for (const item of items) {
    const key = bucketKey(item.transaction.created_at, groupBy);
    const bucket = buckets.get(key) ?? { revenue: 0, units: 0, orders: new Set<string>() };
    bucket.revenue += Number(item.price) * item.quantity;
    bucket.units += item.quantity;
    bucket.orders.add(item.transaction_id);
    buckets.set(key, bucket);
  }

  const points = [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, bucket]) => ({
      period,
      revenue: bucket.revenue,
      units: bucket.units,
      orders: bucket.orders.size,
    }));

  return {
    group_by: groupBy,
    from: from.toISOString(),
    to: to.toISOString(),
    total_revenue: points.reduce((sum, point) => sum + point.revenue, 0),
    total_units: points.reduce((sum, point) => sum + point.units, 0),
    points,
  };
}

export async function getSalesTrend(query: { from?: string; to?: string; groupBy?: string }) {
  return getTransactionTrend(TransactionType.OUTGOING, query);
}

export async function getExpensesTrend(query: { from?: string; to?: string; groupBy?: string }) {
  return getTransactionTrend(TransactionType.INCOMING, query);
}

/** Маржа (selling_price − purchase_price) по товарах і в розрізі категорій. */
export async function getMargin() {
  const products = await prisma.product.findMany({
    where: { is_active: true },
    select: {
      id: true,
      sku: true,
      name: true,
      category: true,
      purchase_price: true,
      selling_price: true,
      quantity: true,
    },
    orderBy: { name: "asc" },
  });

  const items = products.map((product) => {
    const purchase = Number(product.purchase_price);
    const selling = Number(product.selling_price);
    const margin = selling - purchase;
    return {
      id: product.id,
      sku: product.sku,
      name: product.name,
      category: product.category,
      purchase_price: purchase,
      selling_price: selling,
      margin,
      margin_percent: purchase > 0 ? (margin / purchase) * 100 : 0,
      quantity: product.quantity,
    };
  });

  const byCategory = new Map<string, { category: string; products: number; margin_sum: number; percent_sum: number }>();

  for (const item of items) {
    const current = byCategory.get(item.category) ?? {
      category: item.category,
      products: 0,
      margin_sum: 0,
      percent_sum: 0,
    };
    current.products += 1;
    current.margin_sum += item.margin;
    current.percent_sum += item.margin_percent;
    byCategory.set(item.category, current);
  }

  const categories = [...byCategory.values()]
    .map((entry) => ({
      category: entry.category,
      products: entry.products,
      avg_margin: entry.margin_sum / entry.products,
      avg_margin_percent: entry.percent_sum / entry.products,
    }))
    .sort((a, b) => b.avg_margin_percent - a.avg_margin_percent);

  return { products: items, categories };
}

/**
 * Фінансове зведення для KPI-карток дашборду:
 * - expenses ("Витрати") — усе витрачене на закупівлю: SUM(quantity × price) по INCOMING;
 * - revenue ("Прибуток" за термінологією користувача) — усе виручене з продажів:
 *   SUM(quantity × price) по OUTGOING.
 * Маржу (продаж мінус собівартість) свідомо не рахуємо тут: TransactionItem не
 * зберігає собівартість на момент продажу, тому таке число було б лише
 * наближенням за поточною purchase_price, а не історично точною маржею.
 */
export async function getFinancialSummary(query: { from?: string; to?: string }) {
  const range = buildRange(query.from, query.to);

  const [incomingItems, outgoingItems] = await Promise.all([
    prisma.transactionItem.findMany({
      where: { transaction: { type: TransactionType.INCOMING, created_at: range } },
      select: { quantity: true, price: true },
    }),
    prisma.transactionItem.findMany({
      where: { transaction: { type: TransactionType.OUTGOING, created_at: range } },
      select: { quantity: true, price: true },
    }),
  ]);

  const expenses = incomingItems.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  const revenue = outgoingItems.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);

  return { expenses, revenue };
}

/** Постачальники за кешованим rating (розділ 4.1), від кращого до гіршого. */
export async function getSuppliersRating() {
  const suppliers = await prisma.supplier.findMany({
    select: {
      id: true,
      name: true,
      contact_info: true,
      rating: true,
      _count: { select: { transactions: true } },
    },
    orderBy: { rating: { sort: "desc", nulls: "last" } },
  });

  return suppliers.map((supplier) => ({
    id: supplier.id,
    name: supplier.name,
    contact_info: supplier.contact_info,
    rating: supplier.rating,
    deliveries: supplier._count.transactions,
  }));
}
