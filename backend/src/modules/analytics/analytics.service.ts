import { Prisma, TransactionType, Unit } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { DAY_MS, PeriodQuery, addDays, businessDate, parseDateBoundary, startOfBusinessDay } from "../../lib/dates";
import { parseChoice } from "../../lib/http";
import { ZERO, lineTotal, percentOf, roundMoney, sumAmounts } from "../../lib/quantities";
import { transactionTypeValue, utcTimestamp } from "../../lib/sql";
import { AppError } from "../../middleware/errorHandler";
import { consumptionForecast, stockStatus } from "../products";

const DEFAULT_PERIOD_DAYS = 30;
const DEFAULT_FORECAST_DAYS = 14;
const MAX_LOOKBACK_DAYS = 365;
const DEFAULT_TOP_DRINKS = 10;
const MAX_TOP_DRINKS = 50;
const SHORTAGE_REASON = "Нестача при інвентаризації";
const MISSING_REASON = "Без причини";
const DAYS_PER_WEEK = 7;
const GROUP_BY_OPTIONS = ["day", "week"] as const;

type GroupBy = (typeof GROUP_BY_OPTIONS)[number];

interface Period {
  from: Date;
  to: Date;
}

interface SalesTotals {
  revenue: Prisma.Decimal;
  cost: Prisma.Decimal;
  portions: number;
}

interface HourlySales extends SalesTotals {
  hour: Date;
}

interface HourlyAmount {
  hour: Date;
  amount: Prisma.Decimal;
}

interface LossRow {
  id: string;
  name: string;
  unit: Unit;
  type: TransactionType;
  reason: string | null;
  quantity: Prisma.Decimal;
  value: Prisma.Decimal;
}

interface ProductLoss {
  id: string;
  name: string;
  unit: Unit;
  quantity: Prisma.Decimal;
  value: Prisma.Decimal;
}

const SALES_TOTALS = Prisma.sql`
  COALESCE(SUM(si.price * si.quantity), 0) AS revenue,
  COALESCE(SUM(si.unit_cost * si.quantity), 0) AS cost,
  COALESCE(SUM(si.quantity), 0)::int AS portions`;

function saleItemsWithin({ from, to }: Period): Prisma.Sql {
  return Prisma.sql`
    FROM "SaleItem" si
    JOIN "Sale" s ON s.id = si.sale_id
    WHERE s.created_at >= ${utcTimestamp(from)} AND s.created_at <= ${utcTimestamp(to)}`;
}

function stockItemsWithin({ from, to }: Period): Prisma.Sql {
  return Prisma.sql`
    FROM "TransactionItem" ti
    JOIN "Transaction" t ON t.id = ti.transaction_id
    WHERE t.created_at >= ${utcTimestamp(from)} AND t.created_at <= ${utcTimestamp(to)}`;
}

function resolvePeriod(query: PeriodQuery): Period {
  const to = query.to ? parseDateBoundary(query.to, true) : new Date();
  const from = query.from
    ? parseDateBoundary(query.from, false)
    : startOfBusinessDay(addDays(businessDate(to), -(DEFAULT_PERIOD_DAYS - 1)));
  if (from > to) {
    throw new AppError(400, "Початок періоду пізніше за кінець");
  }
  return { from, to };
}

function clampDays(value: string | undefined, fallback: number) {
  return Math.min(MAX_LOOKBACK_DAYS, Math.max(1, Math.floor(Number(value)) || fallback));
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * DAY_MS);
}

async function stockValueByType(type: TransactionType, period: Period, onlyNegative = false): Promise<Prisma.Decimal> {
  const [row] = await prisma.$queryRaw<{ value: Prisma.Decimal }[]>`
    SELECT COALESCE(SUM(ABS(ti.quantity) * ti.price), 0) AS value
    ${stockItemsWithin(period)}
      AND t.type = ${transactionTypeValue(type)}
      ${onlyNegative ? Prisma.sql`AND ti.quantity < 0` : Prisma.empty}`;
  return row.value;
}

async function salesTotals(period: Period): Promise<SalesTotals> {
  const [row] = await prisma.$queryRaw<SalesTotals[]>`SELECT ${SALES_TOTALS} ${saleItemsWithin(period)}`;
  return row;
}

export async function getSummary(query: PeriodQuery) {
  const period = resolvePeriod(query);
  const { from, to } = period;

  const [{ revenue, cost, portions }, salesCount, purchases, writeOffs, shortages] = await Promise.all([
    salesTotals(period),
    prisma.sale.count({ where: { created_at: { gte: from, lte: to } } }),
    stockValueByType(TransactionType.INCOMING, period),
    stockValueByType(TransactionType.WRITE_OFF, period),
    stockValueByType(TransactionType.ADJUSTMENT, period, true),
  ]);

  const losses = writeOffs.add(shortages);

  return {
    from,
    to,
    revenue: roundMoney(revenue),
    cost_of_goods: roundMoney(cost),
    gross_profit: roundMoney(revenue.sub(cost)),
    food_cost_percent: percentOf(cost, revenue),
    portions,
    sales_count: salesCount,
    purchases: roundMoney(purchases),
    write_off_value: roundMoney(writeOffs),
    inventory_shortage_value: roundMoney(shortages),
    losses: roundMoney(losses),
    losses_percent: percentOf(losses, revenue),
  };
}

function weekStart(isoDate: string): string {
  const weekday = (new Date(`${isoDate}T00:00:00Z`).getUTCDay() + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK;
  return addDays(isoDate, -weekday);
}

function dayKey(day: string, groupBy: GroupBy): string {
  return groupBy === "week" ? weekStart(day) : day;
}

function emptyBuckets<T>({ from, to }: Period, groupBy: GroupBy, create: () => T): Map<string, T> {
  const buckets = new Map<string, T>();
  const lastDay = businessDate(to);
  for (let day = businessDate(from); day <= lastDay; day = addDays(day, 1)) {
    const key = dayKey(day, groupBy);
    if (!buckets.has(key)) {
      buckets.set(key, create());
    }
  }
  return buckets;
}

function sortedBuckets<T>(buckets: Map<string, T>): [string, T][] {
  return [...buckets.entries()].sort(([a], [b]) => a.localeCompare(b));
}

function resolveGroupBy(value?: string): GroupBy {
  return parseChoice(GROUP_BY_OPTIONS, value, "groupBy має бути day або week") ?? "day";
}

export async function getSalesTrend(query: PeriodQuery & { groupBy?: string }) {
  const groupBy = resolveGroupBy(query.groupBy);
  const period = resolvePeriod(query);

  const rows = await prisma.$queryRaw<HourlySales[]>`
    SELECT date_trunc('hour', s.created_at) AS hour, ${SALES_TOTALS}
    ${saleItemsWithin(period)}
    GROUP BY 1`;

  const buckets = emptyBuckets(period, groupBy, (): SalesTotals => ({ revenue: ZERO, cost: ZERO, portions: 0 }));
  for (const row of rows) {
    const bucket = buckets.get(dayKey(businessDate(row.hour), groupBy));
    if (!bucket) {
      continue;
    }
    bucket.revenue = bucket.revenue.add(row.revenue);
    bucket.cost = bucket.cost.add(row.cost);
    bucket.portions += row.portions;
  }

  const points = sortedBuckets(buckets).map(([key, bucket]) => ({
    period: key,
    revenue: roundMoney(bucket.revenue),
    cost: roundMoney(bucket.cost),
    portions: bucket.portions,
  }));

  return {
    group_by: groupBy,
    from: period.from,
    to: period.to,
    total_revenue: sumAmounts(points.map((point) => point.revenue)),
    total_cost: sumAmounts(points.map((point) => point.cost)),
    total_portions: points.reduce((sum, point) => sum + point.portions, 0),
    points,
  };
}

export async function getPurchasesTrend(query: PeriodQuery & { groupBy?: string }) {
  const groupBy = resolveGroupBy(query.groupBy);
  const period = resolvePeriod(query);

  const rows = await prisma.$queryRaw<HourlyAmount[]>`
    SELECT date_trunc('hour', t.created_at) AS hour, SUM(ti.quantity * ti.price) AS amount
    ${stockItemsWithin(period)}
      AND t.type = ${transactionTypeValue(TransactionType.INCOMING)}
    GROUP BY 1`;

  const buckets = emptyBuckets(period, groupBy, () => ZERO);
  for (const row of rows) {
    const key = dayKey(businessDate(row.hour), groupBy);
    const amount = buckets.get(key);
    if (amount) {
      buckets.set(key, amount.add(row.amount));
    }
  }

  const points = sortedBuckets(buckets).map(([key, amount]) => ({ period: key, amount: roundMoney(amount) }));

  return {
    group_by: groupBy,
    from: period.from,
    to: period.to,
    total_amount: sumAmounts(points.map((point) => point.amount)),
    points,
  };
}

export async function getTopDrinks(query: PeriodQuery & { limit?: string }) {
  const period = resolvePeriod(query);
  const limit = Math.min(MAX_TOP_DRINKS, Math.max(1, Math.floor(Number(query.limit)) || DEFAULT_TOP_DRINKS));

  const drinks = await prisma.$queryRaw<(SalesTotals & { id: string; name: string; category: string })[]>`
    SELECT m.id, m.name, m.category, totals.portions, totals.revenue, totals.cost
    FROM (
      SELECT si.menu_item_id, ${SALES_TOTALS}
      ${saleItemsWithin(period)}
      GROUP BY si.menu_item_id
    ) totals
    JOIN "MenuItem" m ON m.id = totals.menu_item_id
    ORDER BY totals.revenue DESC, m.name ASC
    LIMIT ${limit}`;

  return drinks.map((drink) => ({
    ...drink,
    revenue: roundMoney(drink.revenue),
    cost: roundMoney(drink.cost),
    profit: roundMoney(drink.revenue.sub(drink.cost)),
    food_cost_percent: percentOf(drink.cost, drink.revenue),
  }));
}

function runsOutOn(daysLeft: number | null): string | null {
  return daysLeft === null ? null : businessDate(new Date(Date.now() + daysLeft * DAY_MS));
}

export async function getStockForecast(query: { days?: string }) {
  const days = clampDays(query.days, DEFAULT_FORECAST_DAYS);

  const [products, consumed] = await Promise.all([
    prisma.product.findMany({ where: { is_active: true }, orderBy: { name: "asc" } }),
    prisma.transactionItem.groupBy({
      by: ["product_id"],
      where: { transaction: { type: TransactionType.CONSUMPTION, created_at: { gte: daysAgo(days) } } },
      _sum: { quantity: true },
    }),
  ]);

  const consumedByProduct = new Map(consumed.map((row) => [row.product_id, row._sum.quantity ?? ZERO]));

  return {
    days,
    items: products
      .map((product) => {
        const forecast = consumptionForecast(product.quantity, consumedByProduct.get(product.id) ?? ZERO, days);
        return {
          id: product.id,
          sku: product.sku,
          name: product.name,
          category: product.category,
          unit: product.unit,
          quantity: product.quantity.toNumber(),
          min_threshold: product.min_threshold.toNumber(),
          par_level: product.par_level.toNumber(),
          status: stockStatus(product),
          ...forecast,
          runs_out_on: runsOutOn(forecast.days_left),
        };
      })
      .sort((a, b) => (a.days_left ?? Number.POSITIVE_INFINITY) - (b.days_left ?? Number.POSITIVE_INFINITY)),
  };
}

export async function getStaleProducts(query: { days?: string }) {
  const days = clampDays(query.days, DEFAULT_PERIOD_DAYS);
  const since = daysAgo(days);

  const [products, lastUse] = await Promise.all([
    prisma.product.findMany({ where: { is_active: true, quantity: { gt: 0 } }, orderBy: { name: "asc" } }),
    prisma.$queryRaw<{ product_id: string; last_used_at: Date }[]>`
      SELECT ti.product_id, MAX(t.created_at) AS last_used_at
      FROM "TransactionItem" ti
      JOIN "Transaction" t ON t.id = ti.transaction_id
      WHERE t.type = ${transactionTypeValue(TransactionType.CONSUMPTION)}
      GROUP BY ti.product_id`,
  ]);

  const lastUseByProduct = new Map(lastUse.map((row) => [row.product_id, row.last_used_at]));

  return {
    days,
    items: products.flatMap((product) => {
      const lastUsedAt = lastUseByProduct.get(product.id) ?? null;
      if (lastUsedAt && lastUsedAt >= since) {
        return [];
      }
      return [
        {
          id: product.id,
          sku: product.sku,
          name: product.name,
          category: product.category,
          unit: product.unit,
          quantity: product.quantity.toNumber(),
          stock_value: lineTotal(product.quantity, product.purchase_price),
          last_used_at: lastUsedAt,
          days_without_use: lastUsedAt ? Math.floor((Date.now() - lastUsedAt.getTime()) / DAY_MS) : null,
        },
      ];
    }),
  };
}

export async function getLosses(query: PeriodQuery) {
  const period = resolvePeriod(query);

  const rows = await prisma.$queryRaw<LossRow[]>`
    SELECT p.id, p.name, p.unit, losses.type, losses.reason, losses.quantity, losses.value
    FROM (
      SELECT ti.product_id, t.type, t.reason, SUM(ABS(ti.quantity)) AS quantity, SUM(ABS(ti.quantity) * ti.price) AS value
      ${stockItemsWithin(period)}
        AND (
          t.type = ${transactionTypeValue(TransactionType.WRITE_OFF)}
          OR (t.type = ${transactionTypeValue(TransactionType.ADJUSTMENT)} AND ti.quantity < 0)
        )
      GROUP BY ti.product_id, t.type, t.reason
    ) losses
    JOIN "Product" p ON p.id = losses.product_id`;

  const byReason = new Map<string, Prisma.Decimal>();
  const byProduct = new Map<string, ProductLoss>();

  for (const { type, reason, quantity, value, ...item } of rows) {
    const label = type === TransactionType.ADJUSTMENT ? SHORTAGE_REASON : reason ?? MISSING_REASON;
    byReason.set(label, (byReason.get(label) ?? ZERO).add(value));

    const product = byProduct.get(item.id) ?? { ...item, quantity: ZERO, value: ZERO };
    product.quantity = product.quantity.add(quantity);
    product.value = product.value.add(value);
    byProduct.set(item.id, product);
  }

  return {
    from: period.from,
    to: period.to,
    total: roundMoney([...byReason.values()].reduce((sum, value) => sum.add(value), ZERO)),
    by_reason: [...byReason.entries()]
      .map(([reason, value]) => ({ reason, value: roundMoney(value) }))
      .sort((a, b) => b.value - a.value),
    by_product: [...byProduct.values()]
      .map((product) => ({ ...product, quantity: product.quantity.toNumber(), value: roundMoney(product.value) }))
      .sort((a, b) => b.value - a.value),
  };
}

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

  return suppliers.map(({ _count, ...supplier }) => ({ ...supplier, deliveries: _count.transactions }));
}

export interface IngredientConsumption {
  product: { id: string; sku: string; name: string; unit: Unit };
  quantity: Prisma.Decimal;
  value: Prisma.Decimal;
}

export async function getIngredientConsumption(query: PeriodQuery): Promise<IngredientConsumption[]> {
  const rows = await prisma.$queryRaw<(IngredientConsumption["product"] & { quantity: Prisma.Decimal; value: Prisma.Decimal })[]>`
    SELECT p.id, p.sku, p.name, p.unit, consumed.quantity, consumed.value
    FROM (
      SELECT ti.product_id, SUM(ti.quantity) AS quantity, SUM(ti.quantity * ti.price) AS value
      ${stockItemsWithin(resolvePeriod(query))}
        AND t.type = ${transactionTypeValue(TransactionType.CONSUMPTION)}
      GROUP BY ti.product_id
    ) consumed
    JOIN "Product" p ON p.id = consumed.product_id
    ORDER BY consumed.value DESC, p.name ASC`;

  return rows.map(({ quantity, value, ...product }) => ({ product, quantity, value }));
}
