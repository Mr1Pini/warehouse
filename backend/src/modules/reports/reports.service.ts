import { Prisma, PurchaseOrderStatus, Role, TransactionType, Unit } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { PeriodQuery, dateRangeFilter } from "../../lib/dates";
import { isValidEan13 } from "../../lib/ean13";
import { ZERO, lineTotal, roundMoney, sumAmounts, unitLabels } from "../../lib/quantities";
import { JwtPayload } from "../../middleware/authenticate";
import { AppError } from "../../middleware/errorHandler";
import { getIngredientConsumption, getSalesTrend, getSummary, getTopDrinks } from "../analytics";
import { getSessionById } from "../inventory";
import { StockStatus, stockStatus } from "../products";
import { getOrderById, orderNumber } from "../purchase-orders";
import { getTransactionById } from "../transactions";
import { Label } from "./labels.template";
import { ReportColumn, ReportDocument, ReportRow, RowTone } from "./report-document";
import { formatDate, formatDateTime, formatMoney } from "./reports.templates";

const DOCUMENT_NUMBER_LENGTH = 8;
const EMPTY_DOCUMENT = "Позицій немає";
const TOTAL_LABEL = "Разом";

const PRODUCT_COLUMNS: ReportColumn[] = [
  { label: "Артикул", kind: "code", width: 14 },
  { label: "Позиція" },
  { label: "Од.", kind: "code", width: 6 },
];

interface ProductCells {
  sku: string;
  name: string;
  unit: Unit;
}

function productCells(product: ProductCells): string[] {
  return [product.sku, product.name, unitLabels[product.unit]];
}

const transactionTypeLabels: Record<TransactionType, string> = {
  INCOMING: "Прихід",
  CONSUMPTION: "Витрата на продаж",
  WRITE_OFF: "Списання",
  ADJUSTMENT: "Коригування",
};

const transactionTitles: Record<TransactionType, string> = {
  INCOMING: "Прибуткова накладна",
  CONSUMPTION: "Витрата інгредієнтів на продаж",
  WRITE_OFF: "Акт списання",
  ADJUSTMENT: "Акт коригування залишків",
};

const orderStatusLabels: Record<PurchaseOrderStatus, string> = {
  DRAFT: "Чернетка",
  SENT: "Надіслано",
  RECEIVED: "Отримано",
  CANCELLED: "Скасовано",
};

const roleLabels: Record<Role, string> = {
  ADMIN: "Адміністратор",
  MANAGER: "Менеджер",
  BARISTA: "Бариста",
};

const stockStatusLabels: Record<StockStatus, string> = { DEFICIT: "Дефіцит", REORDER: "Дозамовити", OK: "У нормі" };

export function documentNumber(id: string): string {
  return id.slice(0, DOCUMENT_NUMBER_LENGTH).toUpperCase();
}

export async function transactionDocument(id: string, requester: JwtPayload): Promise<ReportDocument> {
  const transaction = await getTransactionById(id);
  if (requester.role === Role.BARISTA && transaction.user.id !== requester.userId) {
    throw new AppError(403, "Бариста може завантажити лише власні документи");
  }
  const isIncoming = transaction.type === TransactionType.INCOMING;

  const meta = [
    { label: "Тип операції", value: transactionTypeLabels[transaction.type] },
    { label: "Оформив", value: transaction.user.full_name },
    { label: "Позицій", value: transaction.items.length },
  ];
  if (transaction.supplier) {
    meta.push({ label: "Постачальник", value: transaction.supplier.name });
  }
  if (transaction.purchase_order) {
    meta.push({ label: "За замовленням", value: orderNumber(transaction.purchase_order.id) });
  }
  if (transaction.reason) {
    meta.push({ label: "Причина", value: transaction.reason });
  }

  const rows: ReportRow[] = transaction.items.map((item) => {
    const short = item.ordered_quantity !== null && item.quantity.lessThan(item.ordered_quantity);
    return {
      cells: [
        ...productCells(item.product),
        ...(isIncoming ? [item.ordered_quantity?.toNumber() ?? null] : []),
        item.quantity.toNumber(),
        item.price.toNumber(),
        item.total,
      ],
      tone: short ? "warning" : undefined,
    };
  });

  return {
    title: `${transactionTitles[transaction.type]} № ${documentNumber(transaction.id)}`,
    subtitle: formatDateTime(transaction.created_at),
    badge: transactionTypeLabels[transaction.type],
    meta,
    tables: [
      {
        columns: [
          ...PRODUCT_COLUMNS,
          ...(isIncoming ? [{ label: "Замовлено", kind: "quantity" as const }] : []),
          { label: transaction.type === TransactionType.ADJUSTMENT ? "Різниця" : "Кількість", kind: "quantity" },
          { label: "Ціна, грн", kind: "money" },
          { label: "Сума, грн", kind: "money" },
        ],
        rows,
        total: { label: TOTAL_LABEL, value: transaction.total_amount },
        empty: EMPTY_DOCUMENT,
      },
    ],
    signatures: isIncoming ? ["Здав (постачальник)", "Прийняв"] : ["Склав", "Затвердив"],
    footnote: isIncoming ? "Рядки з недопоставкою виділено." : undefined,
  };
}

function differenceTone(difference: Prisma.Decimal): RowTone | undefined {
  if (difference.lessThan(ZERO)) {
    return "danger";
  }
  return difference.greaterThan(ZERO) ? "warning" : undefined;
}

export async function inventoryDocument(id: string): Promise<ReportDocument> {
  const session = await getSessionById(id);

  return {
    title: `Акт інвентаризації № ${documentNumber(session.id)}`,
    subtitle: formatDateTime(session.created_at),
    badge: session.mismatches ? `Розбіжностей: ${session.mismatches}` : "Без розбіжностей",
    meta: [
      { label: "Провів", value: session.user.full_name },
      { label: "Перераховано позицій", value: session.positions },
      { label: "Розбіжностей", value: session.mismatches },
      { label: "Нестача, грн", value: formatMoney(session.shortage_value) },
      { label: "Надлишок, грн", value: formatMoney(session.surplus_value) },
      ...(session.note ? [{ label: "Примітка", value: session.note }] : []),
    ],
    tables: [
      {
        columns: [
          ...PRODUCT_COLUMNS,
          { label: "За обліком", kind: "quantity" },
          { label: "Фактично", kind: "quantity" },
          { label: "Різниця", kind: "quantity" },
          { label: "Ціна, грн", kind: "money" },
          { label: "Сума різниці, грн", kind: "money" },
        ],
        rows: session.counts.map((count) => ({
          cells: [
            ...productCells(count.product),
            count.expected_qty.toNumber(),
            count.actual_qty.toNumber(),
            count.difference.toNumber(),
            count.price.toNumber(),
            count.difference_value,
          ],
          tone: differenceTone(count.difference),
        })),
        empty: EMPTY_DOCUMENT,
      },
    ],
    signatures: ["Матеріально відповідальна особа", "Керівник закладу"],
  };
}

export async function orderDocument(id: number): Promise<ReportDocument> {
  const order = await getOrderById(id);

  return {
    title: `Замовлення постачальнику ${order.number}`,
    subtitle: formatDateTime(order.created_at),
    badge: orderStatusLabels[order.status],
    meta: [
      { label: "Постачальник", value: order.supplier.name },
      { label: "Контакти", value: order.supplier.contact_info ?? "-" },
      { label: "Сформував", value: order.user.full_name },
      { label: "Статус", value: orderStatusLabels[order.status] },
      { label: "Позицій", value: order.items.length },
      ...(order.note ? [{ label: "Примітка", value: order.note }] : []),
    ],
    tables: [
      {
        columns: [
          ...PRODUCT_COLUMNS,
          { label: "Кількість", kind: "quantity" },
          { label: "Ціна, грн", kind: "money" },
          { label: "Сума, грн", kind: "money" },
        ],
        rows: order.items.map((item) => ({
          cells: [...productCells(item.product), item.quantity.toNumber(), item.price.toNumber(), item.total],
        })),
        total: { label: TOTAL_LABEL, value: order.total_amount },
        empty: EMPTY_DOCUMENT,
      },
    ],
    signatures: ["Замовник", "Постачальник"],
  };
}

async function activeProducts() {
  return prisma.product.findMany({
    where: { is_active: true },
    include: { supplier: { select: { name: true } } },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
}

async function activeStock() {
  const products = await activeProducts();
  return products.map((product) => ({ ...product, status: stockStatus(product) }));
}

function countWithStatus(products: { status: StockStatus }[], status: StockStatus): number {
  return products.filter((product) => product.status === status).length;
}

export async function deficitDocument(): Promise<ReportDocument> {
  const products = (await activeStock())
    .filter((product) => product.status !== "OK")
    .map((product) => {
      const missing = product.par_level.sub(product.quantity);
      return { ...product, missing, toOrderValue: lineTotal(missing, product.purchase_price) };
    });
  const toOrderTotal = sumAmounts(products.map((product) => product.toOrderValue));

  return {
    title: "Позиції нижче норми запасу",
    subtitle: `Станом на ${formatDateTime(new Date())}`,
    badge: `Позицій: ${products.length}`,
    meta: [
      { label: "У дефіциті", value: countWithStatus(products, "DEFICIT") },
      { label: "Треба дозамовити", value: countWithStatus(products, "REORDER") },
      { label: "Орієнтовна закупівля, грн", value: formatMoney(toOrderTotal) },
    ],
    tables: [
      {
        columns: [
          { label: "Артикул", kind: "code", width: 14 },
          { label: "Позиція" },
          { label: "Постачальник", width: 22 },
          { label: "Од.", kind: "code", width: 6 },
          { label: "Залишок", kind: "quantity" },
          { label: "Поріг", kind: "quantity" },
          { label: "Норма", kind: "quantity" },
          { label: "До норми", kind: "quantity" },
          { label: "Сума, грн", kind: "money" },
        ],
        rows: products.map((product) => ({
          cells: [
            product.sku,
            product.name,
            product.supplier?.name ?? null,
            unitLabels[product.unit],
            product.quantity.toNumber(),
            product.min_threshold.toNumber(),
            product.par_level.toNumber(),
            product.missing.toNumber(),
            product.toOrderValue,
          ],
          tone: product.status === "DEFICIT" ? "danger" : "warning",
        })),
        total: { label: TOTAL_LABEL, value: toOrderTotal },
        empty: "Усі позиції в нормі",
      },
    ],
    footnote: "Звіт формується з поточних залишків.",
  };
}

export async function stockDocument(): Promise<ReportDocument> {
  const products = (await activeStock()).map((product) => ({
    ...product,
    value: lineTotal(product.quantity, product.purchase_price),
  }));
  const totalValue = sumAmounts(products.map((product) => product.value));

  return {
    title: "Залишки складу",
    subtitle: `Станом на ${formatDateTime(new Date())}`,
    badge: `Позицій: ${products.length}`,
    meta: [
      { label: "Вартість запасів, грн", value: formatMoney(totalValue) },
      { label: "У дефіциті", value: countWithStatus(products, "DEFICIT") },
      { label: "Категорій", value: new Set(products.map((product) => product.category)).size },
    ],
    tables: [
      {
        columns: [
          { label: "Артикул", kind: "code", width: 14 },
          { label: "Позиція" },
          { label: "Категорія", width: 18 },
          { label: "Од.", kind: "code", width: 6 },
          { label: "Залишок", kind: "quantity" },
          { label: "Поріг", kind: "quantity" },
          { label: "Норма", kind: "quantity" },
          { label: "Ціна, грн", kind: "money" },
          { label: "Вартість, грн", kind: "money" },
        ],
        rows: products.map((product) => ({
          cells: [
            product.sku,
            product.name,
            product.category,
            unitLabels[product.unit],
            product.quantity.toNumber(),
            product.min_threshold.toNumber(),
            product.par_level.toNumber(),
            product.purchase_price.toNumber(),
            product.value,
          ],
          tone: product.status === "DEFICIT" ? "danger" : undefined,
        })),
        total: { label: TOTAL_LABEL, value: totalValue },
        empty: "Активних позицій немає",
      },
    ],
    footnote: `Стан позиції: ${Object.values(stockStatusLabels).join(", ")}. Червоним виділено дефіцит.`,
  };
}

const SALES_REPORT_DRINKS_LIMIT = "50";

export async function salesDocument(query: PeriodQuery): Promise<ReportDocument> {
  const summary = await getSummary(query);
  const period = { from: summary.from.toISOString(), to: summary.to.toISOString() };
  const [drinks, trend, consumption] = await Promise.all([
    getTopDrinks({ ...period, limit: SALES_REPORT_DRINKS_LIMIT }),
    getSalesTrend({ ...period, groupBy: "day" }),
    getIngredientConsumption(period),
  ]);

  return {
    title: "Продажі та фудкост",
    subtitle: `${formatDate(summary.from)} - ${formatDate(summary.to)}`,
    badge: `Фудкост ${summary.food_cost_percent}%`,
    meta: [
      { label: "Виручка, грн", value: formatMoney(summary.revenue) },
      { label: "Собівартість, грн", value: formatMoney(summary.cost_of_goods) },
      { label: "Валовий прибуток, грн", value: formatMoney(summary.gross_profit) },
      { label: "Фудкост", value: `${summary.food_cost_percent}%` },
      { label: "Продано порцій", value: summary.portions },
      { label: "Закупівлі, грн", value: formatMoney(summary.purchases) },
      { label: "Списання і нестачі, грн", value: formatMoney(summary.losses) },
    ],
    tables: [
      {
        title: "Напої",
        columns: [
          { label: "Напій" },
          { label: "Категорія", width: 18 },
          { label: "Порцій", kind: "count" },
          { label: "Виручка, грн", kind: "money" },
          { label: "Собівартість, грн", kind: "money" },
          { label: "Прибуток, грн", kind: "money" },
          { label: "Фудкост, %", kind: "count" },
        ],
        rows: drinks.map((drink) => ({
          cells: [drink.name, drink.category, drink.portions, drink.revenue, drink.cost, drink.profit, drink.food_cost_percent],
        })),
        empty: "Продажів за період немає",
      },
      {
        title: "По днях",
        columns: [
          { label: "Дата", width: 14 },
          { label: "Порцій", kind: "count" },
          { label: "Виручка, грн", kind: "money" },
          { label: "Собівартість, грн", kind: "money" },
        ],
        rows: trend.points.map((point) => ({ cells: [point.period, point.portions, point.revenue, point.cost] })),
        empty: "Продажів за період немає",
      },
      {
        title: "Витрата інгредієнтів",
        columns: [
          { label: "Артикул", kind: "code", width: 14 },
          { label: "Інгредієнт" },
          { label: "Од.", kind: "code", width: 6 },
          { label: "Витрачено", kind: "quantity" },
          { label: "Собівартість, грн", kind: "money" },
        ],
        rows: consumption.map((row) => ({
          cells: [...productCells(row.product), row.quantity.toNumber(), roundMoney(row.value)],
        })),
        empty: "Витрати за період немає",
      },
    ],
  };
}

interface TransactionTotal {
  transaction_id: string;
  items: number;
  amount: Prisma.Decimal;
}

async function transactionTotals(transactionIds: string[]): Promise<Map<string, TransactionTotal>> {
  if (transactionIds.length === 0) {
    return new Map();
  }
  const rows = await prisma.$queryRaw<TransactionTotal[]>`
    SELECT transaction_id, COUNT(*)::int AS items, SUM(ABS(quantity) * price) AS amount
    FROM "TransactionItem"
    WHERE transaction_id = ANY(${transactionIds})
    GROUP BY transaction_id`;
  return new Map(rows.map((row) => [row.transaction_id, row]));
}

export async function personnelDocument(userId: string, query: PeriodQuery): Promise<ReportDocument> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { full_name: true, email: true, role: true },
  });
  if (!user) {
    throw new AppError(404, "Користувача не знайдено");
  }

  const createdAt = dateRangeFilter(query);

  const [transactions, salesCount] = await Promise.all([
    prisma.transaction.findMany({
      where: { user_id: userId, created_at: createdAt },
      select: { id: true, created_at: true, type: true, reason: true, supplier: { select: { name: true } } },
      orderBy: { created_at: "desc" },
    }),
    prisma.sale.count({ where: { user_id: userId, created_at: createdAt } }),
  ]);
  const totals = await transactionTotals(transactions.map((transaction) => transaction.id));

  const rows = transactions.map((transaction) => {
    const total = totals.get(transaction.id);
    return {
      cells: [
        formatDateTime(transaction.created_at),
        documentNumber(transaction.id),
        transactionTypeLabels[transaction.type],
        transaction.supplier?.name ?? transaction.reason ?? null,
        total?.items ?? 0,
        roundMoney(total?.amount ?? ZERO),
      ],
    };
  });

  return {
    title: `Дії працівника: ${user.full_name}`,
    subtitle: `${query.from ?? "від початку"} - ${query.to ?? "дотепер"}`,
    badge: roleLabels[user.role],
    meta: [
      { label: "Email", value: user.email },
      { label: "Роль", value: roleLabels[user.role] },
      { label: "Документів", value: transactions.length },
      { label: "Продажів оформлено", value: salesCount },
    ],
    tables: [
      {
        columns: [
          { label: "Дата", width: 18 },
          { label: "Документ", kind: "code", width: 12 },
          { label: "Тип", width: 18 },
          { label: "Постачальник / причина" },
          { label: "Позицій", kind: "count" },
          { label: "Сума, грн", kind: "money" },
        ],
        rows,
        empty: "За період документів немає",
      },
    ],
  };
}

const MAX_LABEL_COPIES = 48;
const UUID_PATTERN = /^[0-9a-f-]{36}$/i;

export interface LabelsQuery {
  product_ids?: string;
  copies?: string;
}

function parseLabelIds(value?: string): string[] | undefined {
  if (!value) {
    return undefined;
  }
  const ids = value
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (ids.some((id) => !UUID_PATTERN.test(id))) {
    throw new AppError(400, "Некоректний перелік позицій");
  }
  return ids;
}

function parseCopies(value?: string): number {
  const copies = value === undefined ? 1 : Number(value);
  if (!Number.isInteger(copies) || copies < 1 || copies > MAX_LABEL_COPIES) {
    throw new AppError(400, `Кількість копій має бути від 1 до ${MAX_LABEL_COPIES}`);
  }
  return copies;
}

export async function labelsData(query: LabelsQuery): Promise<Label[]> {
  const ids = parseLabelIds(query.product_ids);
  const copies = parseCopies(query.copies);

  const products = await prisma.product.findMany({
    where: { barcode: { not: null }, ...(ids ? { id: { in: ids } } : { is_active: true }) },
    select: { name: true, sku: true, barcode: true },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });

  const unprintable = products.find(({ barcode }) => !barcode || !isValidEan13(barcode));
  if (ids && unprintable) {
    throw new AppError(400, `Штрихкод позиції "${unprintable.name}" не у форматі EAN-13, етикетку не надрукувати`);
  }
  const printable = products.flatMap(({ barcode, ...product }) =>
    barcode && isValidEan13(barcode) ? [{ ...product, barcode }] : [],
  );
  if (printable.length === 0) {
    throw new AppError(400, "Немає позицій зі штрихкодом для друку");
  }

  return printable.flatMap((label) => Array.from({ length: copies }, () => label));
}
