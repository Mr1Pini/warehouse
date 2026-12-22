import { Prisma, Unit } from "@prisma/client";
import { z } from "zod";
import { AppError } from "../middleware/errorHandler";

export const ZERO = new Prisma.Decimal(0);

export const QUANTITY_DECIMALS = 3;
const MONEY_DECIMALS = 2;
const PERCENT_DECIMALS = 1;
const PERCENT = 100;
const SCALE_TOLERANCE = 1e-6;

function hasDecimals(decimals: number) {
  const scale = 10 ** decimals;
  return (value: number) => Math.abs(Math.round(value * scale) - value * scale) < SCALE_TOLERANCE;
}

const quantityNumber = z.number({ invalid_type_error: "Кількість має бути числом" });
const QUANTITY_PRECISION_MESSAGE = "Кількість задається з точністю до 0,001";

export const positiveQuantity = quantityNumber
  .positive("Кількість має бути більшою за 0")
  .refine(hasDecimals(QUANTITY_DECIMALS), QUANTITY_PRECISION_MESSAGE);

export const nonNegativeQuantity = quantityNumber
  .nonnegative("Кількість не може бути від'ємною")
  .refine(hasDecimals(QUANTITY_DECIMALS), QUANTITY_PRECISION_MESSAGE);

export const money = z
  .number({ invalid_type_error: "Ціна має бути числом" })
  .positive("Ціна має бути додатною")
  .refine(hasDecimals(MONEY_DECIMALS), "Ціна задається з точністю до копійки");

export const unitLabels: Record<Unit, string> = { KG: "кг", L: "л", PCS: "шт" };

export function toDecimal(value: number | Prisma.Decimal): Prisma.Decimal {
  return new Prisma.Decimal(value).toDecimalPlaces(QUANTITY_DECIMALS);
}

export function assertUnitAllowsQuantity(product: { name: string; unit: Unit }, quantity: Prisma.Decimal) {
  if (product.unit === Unit.PCS && !quantity.isInteger()) {
    throw new AppError(400, `"${product.name}" обліковується в штуках, кількість має бути цілою`);
  }
}

export function roundMoney(value: Prisma.Decimal): number {
  return value.toDecimalPlaces(MONEY_DECIMALS).toNumber();
}

export function lineTotal(quantity: Prisma.Decimal, price: Prisma.Decimal): number {
  return roundMoney(quantity.mul(price));
}

export function sumAmounts(amounts: number[]): number {
  return roundMoney(amounts.reduce((sum, amount) => sum.add(amount), ZERO));
}

export interface PricedLine {
  quantity: Prisma.Decimal;
  price: Prisma.Decimal;
}

export function withLineTotals<T extends PricedLine>(lines: T[]) {
  const items = lines.map((line) => ({ ...line, total: lineTotal(line.quantity, line.price) }));
  return { items, total_amount: sumAmounts(items.map((item) => item.total)) };
}

export function percentOf(part: Prisma.Decimal, whole: Prisma.Decimal): number {
  if (!whole.greaterThan(ZERO)) {
    return 0;
  }
  return part.div(whole).mul(PERCENT).toDecimalPlaces(PERCENT_DECIMALS).toNumber();
}

const amountFormatter = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: QUANTITY_DECIMALS });

export function formatAmount(value: number): string {
  return amountFormatter.format(value);
}

export function formatQuantity(value: Prisma.Decimal | number, unit: Unit): string {
  return `${formatAmount(new Prisma.Decimal(value).toNumber())} ${unitLabels[unit]}`;
}
