import ExcelJS from "exceljs";
import { prisma } from "../../lib/prisma";
import { parseDateBoundary } from "../../lib/dates";
import { AppError } from "../../middleware/errorHandler";
import { getSalesTrend, getTopProducts } from "../analytics/analytics.service";
import { getTransactionById } from "../transactions/transactions.service";
import {
  ActiveProductRow,
  DeficitRow,
  activeProductsHtml,
  deficitHtml,
  formatDateTime,
  invoiceHtml,
  typeLabels,
} from "./reports.templates";

const ACCENT = "FF0F766E"; // teal-700 — той самий акцент, що й у застосунку
const HEADER_TEXT = "FFFFFFFF";
const MONEY_FORMAT = '#,##0.00';

async function renderPdf(html: string): Promise<Buffer> {
  // puppeteer постачається лише як ESM, а бекенд компілюється в CommonJS —
  // динамічний import() єдиний спосіб підключити його без переведення
  // всього проєкту на ESM.
  const { default: puppeteer } = await import("puppeteer");

  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    const page = await browser.newPage();
    // "load", а не "networkidle0": якщо Google Fonts недоступні, рендер не зависає —
    // шаблон просто відмальовується системним sans-serif із фолбека.
    await page.setContent(html, { waitUntil: "load", timeout: 15000 });
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "12mm", bottom: "12mm", left: "10mm", right: "10mm" },
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}

function styleHeaderRow(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: HEADER_TEXT } };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ACCENT } };
  row.alignment = { vertical: "middle" };
  row.height = 20;
}

async function toBuffer(workbook: ExcelJS.Workbook): Promise<Buffer> {
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

function createWorkbook(): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Warehouse Management System";
  workbook.created = new Date();
  return workbook;
}

export async function getInvoiceForExport(id: string) {
  return getTransactionById(id);
}

export async function invoicePdf(id: string): Promise<Buffer> {
  const transaction = await getTransactionById(id);
  return renderPdf(invoiceHtml(transaction));
}

export async function invoiceExcel(id: string): Promise<Buffer> {
  const transaction = await getTransactionById(id);
  const showOrdered = transaction.type === "INCOMING";

  const workbook = createWorkbook();
  const sheet = workbook.addWorksheet("Накладна");

  sheet.addRow([`Накладна № ${transaction.id.slice(0, 8).toUpperCase()}`]).font = {
    bold: true,
    size: 14,
  };
  sheet.addRow(["Тип операції", typeLabels[transaction.type]]);
  sheet.addRow(["Дата", formatDateTime(transaction.created_at)]);
  sheet.addRow(["Оформив", transaction.user.full_name]);
  if (transaction.supplier) sheet.addRow(["Постачальник", transaction.supplier.name]);
  if (transaction.client_name) sheet.addRow(["Клієнт", transaction.client_name]);
  if (transaction.reason) sheet.addRow(["Причина", transaction.reason]);
  if (transaction.inventory_check) {
    sheet.addRow(["Очікувалось", transaction.inventory_check.expected_qty]);
    sheet.addRow(["Фактично", transaction.inventory_check.actual_qty]);
    sheet.addRow([
      "Різниця",
      transaction.inventory_check.difference > 0
        ? `+${transaction.inventory_check.difference}`
        : transaction.inventory_check.difference,
    ]);
  }
  sheet.addRow([]);

  const header = ["SKU", "Товар", "Категорія"];
  if (showOrdered) header.push("Замовлено");
  header.push("Кількість", "Ціна", "Сума");
  styleHeaderRow(sheet.addRow(header));

  for (const item of transaction.items) {
    const row: (string | number)[] = [item.product.sku, item.product.name, item.product.category];
    if (showOrdered) row.push(item.ordered_quantity ?? 0);
    row.push(item.quantity, item.price, item.total);
    sheet.addRow(row);
  }

  const totalRow = sheet.addRow([
    ...Array(header.length - 1).fill(""),
    transaction.total_amount,
  ]);
  totalRow.font = { bold: true };
  totalRow.getCell(header.length - 1).value = "Разом";

  const moneyColumns = showOrdered ? [6, 7] : [5, 6];
  for (const index of moneyColumns) {
    sheet.getColumn(index).numFmt = MONEY_FORMAT;
  }
  sheet.columns.forEach((column, index) => {
    column.width = index === 1 ? 32 : 16;
  });

  return toBuffer(workbook);
}

/**
 * Звіт формується напряму з поточних залишків Product, а не з таблиці
 * Notification: показує актуальний стан складу, а не історію подій (розділ 6.8).
 */
export async function getDeficitRows(): Promise<DeficitRow[]> {
  const products = await prisma.product.findMany({
    where: { is_active: true },
    include: { supplier: { select: { name: true } } },
    orderBy: { name: "asc" },
  });

  return products
    .filter((product) => product.quantity <= product.min_threshold)
    .map((product) => ({
      sku: product.sku,
      name: product.name,
      category: product.category,
      quantity: product.quantity,
      min_threshold: product.min_threshold,
      shortfall: product.min_threshold - product.quantity,
      supplier_name: product.supplier?.name ?? null,
    }));
}

export async function deficitPdf(): Promise<Buffer> {
  return renderPdf(deficitHtml(await getDeficitRows()));
}

export async function deficitExcel(): Promise<Buffer> {
  const rows = await getDeficitRows();

  const workbook = createWorkbook();
  const sheet = workbook.addWorksheet("Дефіцитні товари");

  sheet.addRow(["Дефіцитні товари"]).font = { bold: true, size: 14 };
  sheet.addRow(["Станом на", formatDateTime(new Date())]);
  sheet.addRow(["Позицій", rows.length]);
  sheet.addRow([]);

  styleHeaderRow(
    sheet.addRow(["SKU", "Товар", "Категорія", "Постачальник", "Залишок", "Поріг", "Бракує"]),
  );

  for (const row of rows) {
    sheet.addRow([
      row.sku,
      row.name,
      row.category,
      row.supplier_name ?? "—",
      row.quantity,
      row.min_threshold,
      row.shortfall,
    ]);
  }

  sheet.columns.forEach((column, index) => {
    column.width = index === 1 ? 32 : 18;
  });

  return toBuffer(workbook);
}

export async function turnoverExcel(query: { from?: string; to?: string }): Promise<Buffer> {
  const [trend, top] = await Promise.all([
    getSalesTrend({ from: query.from, to: query.to, groupBy: "day" }),
    getTopProducts({ from: query.from, to: query.to, limit: "100" }),
  ]);

  const workbook = createWorkbook();

  const summary = workbook.addWorksheet("Зведення");
  summary.addRow(["Товарообіг за період"]).font = { bold: true, size: 14 };
  summary.addRow(["Період від", formatDateTime(trend.from)]);
  summary.addRow(["Період до", formatDateTime(trend.to)]);
  summary.addRow([]);
  summary.addRow(["Загальна виручка", trend.total_revenue]).getCell(2).numFmt = MONEY_FORMAT;
  summary.addRow(["Продано одиниць", trend.total_units]);
  summary.addRow(["Позицій в обороті", top.length]);
  summary.getColumn(1).width = 24;
  summary.getColumn(2).width = 22;

  const products = workbook.addWorksheet("Товари");
  styleHeaderRow(products.addRow(["SKU", "Товар", "Категорія", "Продано", "Оборот"]));
  for (const item of top) {
    products.addRow([item.sku, item.name, item.category, item.units_sold, item.revenue]);
  }
  products.getColumn(5).numFmt = MONEY_FORMAT;
  products.columns.forEach((column, index) => {
    column.width = index === 1 ? 32 : 16;
  });

  const daily = workbook.addWorksheet("По днях");
  styleHeaderRow(daily.addRow(["Дата", "Виручка", "Одиниць", "Накладних"]));
  for (const point of trend.points) {
    daily.addRow([point.period, point.revenue, point.units, point.orders]);
  }
  daily.getColumn(2).numFmt = MONEY_FORMAT;
  daily.columns.forEach((column) => {
    column.width = 16;
  });

  return toBuffer(workbook);
}

/** Повний перелік активних товарів каталогу — незалежно від залишку (розділ 6.8). */
export async function getActiveProductsRows(): Promise<ActiveProductRow[]> {
  const products = await prisma.product.findMany({
    where: { is_active: true },
    include: { supplier: { select: { name: true } } },
    orderBy: { name: "asc" },
  });

  return products.map((product) => ({
    sku: product.sku,
    name: product.name,
    category: product.category,
    quantity: product.quantity,
    min_threshold: product.min_threshold,
    purchase_price: Number(product.purchase_price),
    selling_price: Number(product.selling_price),
    supplier_name: product.supplier?.name ?? null,
    status: product.quantity <= product.min_threshold ? "deficit" : "ok",
  }));
}

export async function activeProductsPdf(): Promise<Buffer> {
  return renderPdf(activeProductsHtml(await getActiveProductsRows()));
}

export async function activeProductsExcel(): Promise<Buffer> {
  const rows = await getActiveProductsRows();

  const workbook = createWorkbook();
  const sheet = workbook.addWorksheet("Активні товари");

  sheet.addRow(["Активні товари"]).font = { bold: true, size: 14 };
  sheet.addRow(["Станом на", formatDateTime(new Date())]);
  sheet.addRow(["Позицій", rows.length]);
  sheet.addRow([]);

  styleHeaderRow(
    sheet.addRow(["SKU", "Товар", "Категорія", "Постачальник", "Залишок", "Поріг", "Закупівля", "Продаж", "Стан"]),
  );

  for (const row of rows) {
    sheet.addRow([
      row.sku,
      row.name,
      row.category,
      row.supplier_name ?? "—",
      row.quantity,
      row.min_threshold,
      row.purchase_price,
      row.selling_price,
      row.status === "deficit" ? "Дефіцит" : "У нормі",
    ]);
  }

  sheet.getColumn(7).numFmt = MONEY_FORMAT;
  sheet.getColumn(8).numFmt = MONEY_FORMAT;
  sheet.columns.forEach((column, index) => {
    column.width = index === 1 ? 32 : 16;
  });

  return toBuffer(workbook);
}

interface PersonnelRow {
  id: string;
  type: keyof typeof typeLabels;
  created_at: Date;
  counterparty: string;
  items_count: number;
  total_amount: number;
}

async function getPersonnelRows(userId: string, query: { from?: string; to?: string }): Promise<PersonnelRow[]> {
  const transactions = await prisma.transaction.findMany({
    where: {
      user_id: userId,
      created_at: {
        ...(query.from ? { gte: parseDateBoundary(query.from, false) } : {}),
        ...(query.to ? { lte: parseDateBoundary(query.to, true) } : {}),
      },
    },
    include: {
      supplier: { select: { name: true } },
      items: { select: { quantity: true, price: true } },
    },
    orderBy: { created_at: "desc" },
  });

  return transactions.map((transaction) => ({
    id: transaction.id,
    type: transaction.type,
    created_at: transaction.created_at,
    counterparty: transaction.supplier?.name || transaction.client_name || transaction.reason || "—",
    items_count: transaction.items.length,
    total_amount: transaction.items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0),
  }));
}

/** Звіт про персонал: усі накладні конкретного користувача за період (розділ 6.8). */
export async function personnelExcel(userId: string, query: { from?: string; to?: string }): Promise<Buffer> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { full_name: true, email: true, role: true },
  });
  if (!user) {
    throw new AppError(404, "Користувача не знайдено");
  }

  const rows = await getPersonnelRows(userId, query);
  const totalAmount = rows.reduce((sum, row) => sum + row.total_amount, 0);

  const workbook = createWorkbook();
  const sheet = workbook.addWorksheet("Звіт по персоналу");

  sheet.addRow([`Звіт по персоналу: ${user.full_name}`]).font = { bold: true, size: 14 };
  sheet.addRow(["Email", user.email]);
  sheet.addRow(["Період від", query.from ? formatDateTime(parseDateBoundary(query.from, false)) : "від початку"]);
  sheet.addRow(["Період до", query.to ? formatDateTime(parseDateBoundary(query.to, true)) : "дотепер"]);
  sheet.addRow(["Накладних", rows.length]);
  sheet.addRow(["Загальна сума", totalAmount]).getCell(2).numFmt = MONEY_FORMAT;
  sheet.addRow([]);

  styleHeaderRow(sheet.addRow(["Дата", "Тип", "Контрагент / причина", "Позицій", "Сума"]));

  for (const row of rows) {
    sheet.addRow([
      formatDateTime(row.created_at),
      typeLabels[row.type],
      row.counterparty,
      row.items_count,
      row.total_amount,
    ]);
  }

  sheet.getColumn(5).numFmt = MONEY_FORMAT;
  sheet.columns.forEach((column, index) => {
    column.width = index === 2 ? 28 : 18;
  });

  return toBuffer(workbook);
}
