import { Prisma, TransactionType } from "@prisma/client";
import { DAY_MS, addDays, businessDate, startOfBusinessDay } from "../../lib/dates";
import { withCheckDigit } from "../../lib/ean13";
import { parseChoice } from "../../lib/http";
import { prisma } from "../../lib/prisma";
import { ZERO, lineTotal } from "../../lib/quantities";
import { utcTimestamp } from "../../lib/sql";
import { AppError } from "../../middleware/errorHandler";
import { EXPIRY_WARNING_DAYS } from "../notifications";
import { ensureSupplierExists } from "../suppliers";
import { signedDelta } from "../transactions";
import { CreateProductInput, PAR_LEVEL_MESSAGE, UpdateProductInput } from "./products.schema";

export const STOCK_STATUSES = ["DEFICIT", "REORDER", "OK"] as const;

export type StockStatus = (typeof STOCK_STATUSES)[number];

const NOT_FOUND_MESSAGE = "Позицію не знайдено";
const INTERNAL_BARCODE_PREFIX = "2000";
const INTERNAL_SEQUENCE_DIGITS = 8;
const INTERNAL_BARCODE_PATTERN = `^${INTERNAL_BARCODE_PREFIX}[0-9]{${INTERNAL_SEQUENCE_DIGITS + 1}}$`;
const MAX_EXPIRY_LOOKAHEAD_DAYS = 30;
const MOVEMENT_PERIODS = [7, 30, 90];
const DEFAULT_MOVEMENT_DAYS = 30;
const USAGE_DECIMALS = 3;
const DAYS_LEFT_DECIMALS = 1;

const productInclude = {
  supplier: { select: { id: true, name: true } },
} satisfies Prisma.ProductInclude;

type ProductRecord = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

export interface StockLevels {
  quantity: Prisma.Decimal;
  min_threshold: Prisma.Decimal;
  par_level: Prisma.Decimal;
}

export function stockStatus(product: StockLevels): StockStatus {
  if (product.quantity.lessThanOrEqualTo(product.min_threshold)) {
    return "DEFICIT";
  }
  if (product.quantity.lessThan(product.par_level)) {
    return "REORDER";
  }
  return "OK";
}

export interface ConsumptionForecast {
  daily_usage: number;
  days_left: number | null;
}

export function consumptionForecast(quantity: Prisma.Decimal, consumed: Prisma.Decimal, days: number): ConsumptionForecast {
  const dailyUsage = consumed.div(days);
  return {
    daily_usage: dailyUsage.toDecimalPlaces(USAGE_DECIMALS).toNumber(),
    days_left: dailyUsage.greaterThan(ZERO) ? quantity.div(dailyUsage).toDecimalPlaces(DAYS_LEFT_DECIMALS).toNumber() : null,
  };
}

function present(product: ProductRecord) {
  return {
    ...product,
    status: stockStatus(product),
    stock_value: lineTotal(product.quantity, product.purchase_price),
  };
}

export interface ProductQuery {
  search?: string;
  category?: string;
  status?: string;
  include_inactive?: string;
}

function searchFilter(search: string): Prisma.ProductWhereInput {
  const contains = { contains: search, mode: Prisma.QueryMode.insensitive };
  return { OR: [{ name: contains }, { sku: contains }, { barcode: { contains: search } }] };
}

export async function listProducts(query: ProductQuery) {
  const status = parseChoice(STOCK_STATUSES, query.status, "Невідомий стан запасу");
  const products = await prisma.product.findMany({
    where: {
      ...(query.include_inactive === "true" ? {} : { is_active: true }),
      ...(query.search ? searchFilter(query.search) : {}),
      category: query.category,
    },
    include: productInclude,
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });

  const presented = products.map(present);
  return status ? presented.filter((product) => product.status === status) : presented;
}

export async function listCategories() {
  const rows = await prisma.product.findMany({
    distinct: ["category"],
    select: { category: true },
    orderBy: { category: "asc" },
  });
  return rows.map((row) => row.category);
}

export async function getProductById(id: string) {
  const product = await prisma.product.findUnique({ where: { id }, include: productInclude });
  if (!product) {
    throw new AppError(404, NOT_FOUND_MESSAGE);
  }
  return present(product);
}

export async function getProductByBarcode(barcode: string) {
  const product = await prisma.product.findUnique({ where: { barcode }, include: productInclude });
  if (!product) {
    throw new AppError(404, `Позицію зі штрихкодом ${barcode} не знайдено`);
  }
  return present(product);
}

const uniqueFieldLabels: Record<"sku" | "barcode", string> = { sku: "артикулом", barcode: "штрихкодом" };

async function ensureUnique(field: "sku" | "barcode", value: string, exceptId?: string) {
  const existing = await prisma.product.findFirst({
    where: { [field]: value, ...(exceptId ? { id: { not: exceptId } } : {}) },
    select: { name: true },
  });
  if (existing) {
    throw new AppError(409, `Позиція з таким ${uniqueFieldLabels[field]} вже існує: "${existing.name}"`);
  }
}

export async function createProduct(input: CreateProductInput) {
  await ensureUnique("sku", input.sku);
  if (input.barcode) {
    await ensureUnique("barcode", input.barcode);
  }
  if (input.supplier_id) {
    await ensureSupplierExists(prisma, input.supplier_id);
  }

  const product = await prisma.product.create({
    data: {
      sku: input.sku,
      barcode: input.barcode ?? null,
      name: input.name,
      category: input.category,
      unit: input.unit,
      purchase_price: input.purchase_price,
      min_threshold: input.min_threshold,
      par_level: input.par_level,
      shelf_life_days: input.shelf_life_days ?? null,
      supplier_id: input.supplier_id ?? null,
    },
    include: productInclude,
  });

  return present(product);
}

async function ensureUnitChangeAllowed(id: string) {
  const [operations, recipes] = await Promise.all([
    prisma.transactionItem.count({ where: { product_id: id } }),
    prisma.recipeItem.count({ where: { product_id: id } }),
  ]);
  if (operations + recipes > 0) {
    throw new AppError(409, "Одиницю обліку не можна змінити: позиція вже є в операціях або техкартах");
  }
}

export async function updateProduct(id: string, input: UpdateProductInput) {
  const current = await prisma.product.findUnique({ where: { id } });
  if (!current) {
    throw new AppError(404, NOT_FOUND_MESSAGE);
  }

  if (input.sku && input.sku !== current.sku) {
    await ensureUnique("sku", input.sku, id);
  }
  if (input.barcode && input.barcode !== current.barcode) {
    await ensureUnique("barcode", input.barcode, id);
  }
  if (input.supplier_id) {
    await ensureSupplierExists(prisma, input.supplier_id);
  }
  if (input.unit && input.unit !== current.unit) {
    await ensureUnitChangeAllowed(id);
  }

  const minThreshold = input.min_threshold ?? current.min_threshold.toNumber();
  const parLevel = input.par_level ?? current.par_level.toNumber();
  if (parLevel < minThreshold) {
    throw new AppError(400, PAR_LEVEL_MESSAGE);
  }

  const product = await prisma.product.update({
    where: { id },
    data: {
      sku: input.sku,
      barcode: input.barcode,
      name: input.name,
      category: input.category,
      unit: input.unit,
      purchase_price: input.purchase_price,
      min_threshold: input.min_threshold,
      par_level: input.par_level,
      shelf_life_days: input.shelf_life_days,
      supplier_id: input.supplier_id,
      is_active: input.is_active,
    },
    include: productInclude,
  });

  return present(product);
}

async function lastInternalSequence(): Promise<number> {
  const [latest] = await prisma.$queryRaw<{ barcode: string }[]>`
    SELECT barcode FROM "Product"
    WHERE barcode ~ ${INTERNAL_BARCODE_PATTERN}
    ORDER BY barcode DESC
    LIMIT 1`;
  return latest ? Number(latest.barcode.slice(INTERNAL_BARCODE_PREFIX.length, -1)) : 0;
}

export async function assignInternalBarcode(id: string) {
  const product = await prisma.product.findUnique({ where: { id }, select: { barcode: true } });
  if (!product) {
    throw new AppError(404, NOT_FOUND_MESSAGE);
  }
  if (product.barcode) {
    throw new AppError(409, "У позиції вже є штрихкод");
  }

  const sequence = String((await lastInternalSequence()) + 1).padStart(INTERNAL_SEQUENCE_DIGITS, "0");
  const updated = await prisma.product.update({
    where: { id },
    data: { barcode: withCheckDigit(`${INTERNAL_BARCODE_PREFIX}${sequence}`) },
    include: productInclude,
  });
  return present(updated);
}

interface BatchRecord {
  id: string;
  initial_qty: Prisma.Decimal;
  remaining_qty: Prisma.Decimal;
  expires_at: Date | null;
  received_at: Date;
}

function presentBatch(batch: BatchRecord, now: Date) {
  const daysLeft = batch.expires_at ? Math.floor((batch.expires_at.getTime() - now.getTime()) / DAY_MS) : null;
  return {
    id: batch.id,
    initial_qty: batch.initial_qty.toNumber(),
    remaining_qty: batch.remaining_qty.toNumber(),
    received_at: batch.received_at,
    expires_at: batch.expires_at,
    days_left: daysLeft,
    is_expired: Boolean(batch.expires_at && batch.expires_at < now),
  };
}

function resolveLookaheadDays(value?: string): number {
  const requested = Number(value);
  if (!Number.isFinite(requested)) {
    return EXPIRY_WARNING_DAYS;
  }
  return Math.min(MAX_EXPIRY_LOOKAHEAD_DAYS, Math.max(0, Math.floor(requested)));
}

export async function listExpiringBatches(query: { days?: string }) {
  const days = resolveLookaheadDays(query.days);
  const now = new Date();

  const batches = await prisma.stockBatch.findMany({
    where: { remaining_qty: { gt: 0 }, expires_at: { lte: new Date(now.getTime() + days * DAY_MS) } },
    include: { product: { select: { id: true, sku: true, name: true, unit: true, purchase_price: true } } },
    orderBy: { expires_at: "asc" },
  });

  return {
    days,
    items: batches.map((batch) => ({
      ...presentBatch(batch, now),
      product: { ...batch.product, purchase_price: batch.product.purchase_price.toNumber() },
      value: lineTotal(batch.remaining_qty, batch.product.purchase_price),
    })),
  };
}

interface HourlyMovement {
  hour: Date;
  type: TransactionType;
  quantity: Prisma.Decimal;
}

interface DailyFlow {
  incoming: Prisma.Decimal;
  outgoing: Prisma.Decimal;
}

function resolveMovementDays(value?: string): number {
  const days = Number(value ?? DEFAULT_MOVEMENT_DAYS);
  if (!MOVEMENT_PERIODS.includes(days)) {
    throw new AppError(400, `Період має бути одним із: ${MOVEMENT_PERIODS.join(", ")} днів`);
  }
  return days;
}

function dailyFlows(dates: string[], movements: HourlyMovement[]) {
  const flows = new Map<string, DailyFlow>(dates.map((date) => [date, { incoming: ZERO, outgoing: ZERO }]));
  let consumed = ZERO;
  for (const movement of movements) {
    const flow = flows.get(businessDate(movement.hour));
    if (!flow) {
      continue;
    }
    const delta = signedDelta(movement.type, movement.quantity);
    if (delta.greaterThan(ZERO)) {
      flow.incoming = flow.incoming.add(delta);
    } else {
      flow.outgoing = flow.outgoing.add(delta.negated());
    }
    if (movement.type === TransactionType.CONSUMPTION) {
      consumed = consumed.add(movement.quantity);
    }
  }
  return { flows, consumed };
}

function balanceSeries(dates: string[], flows: Map<string, DailyFlow>, closingBalance: Prisma.Decimal) {
  let balance = closingBalance;
  const series = [...dates].reverse().map((date) => {
    const flow = flows.get(date) ?? { incoming: ZERO, outgoing: ZERO };
    const point = { date, incoming: flow.incoming.toNumber(), outgoing: flow.outgoing.toNumber(), balance: balance.toNumber() };
    balance = balance.sub(flow.incoming).add(flow.outgoing);
    return point;
  });
  return series.reverse();
}

export async function getProductMovement(id: string, query: { days?: string }) {
  const days = resolveMovementDays(query.days);
  const now = new Date();
  const firstDay = addDays(businessDate(now), -(days - 1));

  const [product, movements] = await Promise.all([
    prisma.product.findUnique({
      where: { id },
      include: {
        recipe_items: {
          include: { menu_item: { select: { id: true, name: true, is_active: true } } },
          orderBy: { menu_item: { name: "asc" } },
        },
        batches: { where: { remaining_qty: { gt: 0 } }, orderBy: [{ expires_at: { sort: "asc", nulls: "last" } }, { received_at: "asc" }] },
      },
    }),
    prisma.$queryRaw<HourlyMovement[]>`
      SELECT date_trunc('hour', t.created_at) AS hour, t.type, SUM(ti.quantity) AS quantity
      FROM "TransactionItem" ti
      JOIN "Transaction" t ON t.id = ti.transaction_id
      WHERE ti.product_id = ${id} AND t.created_at >= ${utcTimestamp(startOfBusinessDay(firstDay))}
      GROUP BY 1, t.type, ti.quantity > 0`,
  ]);
  if (!product) {
    throw new AppError(404, NOT_FOUND_MESSAGE);
  }

  const dates = Array.from({ length: days }, (_, index) => addDays(firstDay, index));
  const { flows, consumed } = dailyFlows(dates, movements);

  return {
    days,
    series: balanceSeries(dates, flows, product.quantity),
    ...consumptionForecast(product.quantity, consumed, days),
    used_in: product.recipe_items.map((line) => ({ ...line.menu_item, quantity: line.quantity.toNumber() })),
    batches: product.batches.map((batch) => presentBatch(batch, now)),
  };
}
