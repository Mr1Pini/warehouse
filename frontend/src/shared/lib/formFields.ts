import { z } from "zod";
import { BARCODE_FORMAT_MESSAGE, isBarcode } from "./barcode";
import { toIsoDate } from "./format";

const MAX_QUANTITY = 100_000;
const MAX_MONEY = 1_000_000;
const MAX_SHELF_LIFE_DAYS = 3650;
const QUANTITY_SCALE = 1000;
const MONEY_SCALE = 100;
const SCALE_TOLERANCE = 1e-6;

function hasScale(scale: number) {
  return (value: number) => Math.abs(Math.round(value * scale) - value * scale) < SCALE_TOLERANCE;
}

export const requiredText = (message: string) => z.string().trim().min(1, message);

export const quantityField = z
  .number({ error: "Вкажіть кількість" })
  .positive("Кількість має бути більшою за 0")
  .max(MAX_QUANTITY, "Завелика кількість")
  .refine(hasScale(QUANTITY_SCALE), "Кількість задається з точністю до 0,001");

export const countField = z
  .number({ error: "Вкажіть кількість" })
  .min(0, "Кількість не може бути від'ємною")
  .max(MAX_QUANTITY, "Завелика кількість")
  .refine(hasScale(QUANTITY_SCALE), "Кількість задається з точністю до 0,001");

export const moneyField = z
  .number({ error: "Вкажіть ціну" })
  .positive("Ціна має бути більшою за 0")
  .max(MAX_MONEY, "Завелика сума")
  .refine(hasScale(MONEY_SCALE), "Ціна задається з точністю до копійки");

export const shelfLifeField = z
  .number({ error: "Вкажіть кількість днів" })
  .int("Вкажіть ціле число днів")
  .min(1, "Щонайменше 1 день")
  .max(MAX_SHELF_LIFE_DAYS, "Завеликий термін")
  .nullable();

export const expiryDateField = z
  .string()
  .refine((value) => value === "" || value >= toIsoDate(new Date()), "Термін придатності вже минув");

export function omitEmptyExpiry<T extends { expires_on: string }>({ expires_on, ...line }: T): Omit<T, "expires_on"> & { expires_on?: string } {
  return expires_on ? { ...line, expires_on } : line;
}

export const optionalBarcodeField = z
  .string()
  .trim()
  .refine((value) => value === "" || isBarcode(value), BARCODE_FORMAT_MESSAGE);

export const numberInput = { valueAsNumber: true } as const;

export const optionalNumberInput = {
  setValueAs: (value: string | number | null | undefined) => (value === "" || value === null || value === undefined ? null : Number(value)),
} as const;

export function hasUniqueProducts(lines: { product_id: string }[]): boolean {
  return new Set(lines.map((line) => line.product_id)).size === lines.length;
}

export interface ArrayFieldError {
  message?: string;
  root?: { message?: string };
}

export function arrayErrorMessage(error: ArrayFieldError | undefined): string | undefined {
  return error?.root?.message ?? error?.message;
}

export function sumLineTotals(lines: { quantity: number; price: number }[] | undefined): number {
  return (lines ?? []).reduce((sum, line) => {
    const lineTotal = line.quantity * line.price;
    return Number.isFinite(lineTotal) ? sum + lineTotal : sum;
  }, 0);
}
