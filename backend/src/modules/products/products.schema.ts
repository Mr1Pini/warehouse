import { Unit } from "@prisma/client";
import { z } from "zod";
import { money, nonNegativeQuantity } from "../../lib/quantities";

const BARCODE_PATTERN = /^\d{8,14}$/;
const MAX_SKU_LENGTH = 40;
const MIN_SHELF_LIFE_DAYS = 1;
const MAX_SHELF_LIFE_DAYS = 3650;

export const PAR_LEVEL_MESSAGE = "Норма запасу не може бути меншою за поріг дефіциту";

const fields = {
  sku: z.string().trim().min(1, "Артикул обов'язковий").max(MAX_SKU_LENGTH, "Артикул задовгий"),
  barcode: z
    .string()
    .trim()
    .regex(BARCODE_PATTERN, "Штрихкод має містити 8-14 цифр")
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null)),
  name: z.string().trim().min(1, "Назва обов'язкова"),
  category: z.string().trim().min(1, "Категорія обов'язкова"),
  unit: z.nativeEnum(Unit),
  purchase_price: money,
  min_threshold: nonNegativeQuantity,
  par_level: nonNegativeQuantity,
  shelf_life_days: z
    .number({ invalid_type_error: "Термін придатності має бути числом" })
    .int("Термін придатності вказується в цілих днях")
    .min(MIN_SHELF_LIFE_DAYS, `Термін придатності має бути щонайменше ${MIN_SHELF_LIFE_DAYS} день`)
    .max(MAX_SHELF_LIFE_DAYS, "Завеликий термін придатності")
    .nullable()
    .optional(),
  supplier_id: z.string().uuid("Некоректний постачальник").nullable().optional(),
};

function parLevelNotBelowThreshold(value: { min_threshold?: number; par_level?: number }) {
  return value.min_threshold === undefined || value.par_level === undefined || value.par_level >= value.min_threshold;
}

const parLevelRefinement = { message: PAR_LEVEL_MESSAGE, path: ["par_level"] };

export const createProductSchema = z
  .object(fields)
  .strict()
  .refine(parLevelNotBelowThreshold, parLevelRefinement);

export const updateProductSchema = z
  .object({
    sku: fields.sku.optional(),
    barcode: fields.barcode,
    name: fields.name.optional(),
    category: fields.category.optional(),
    unit: fields.unit.optional(),
    purchase_price: fields.purchase_price.optional(),
    min_threshold: fields.min_threshold.optional(),
    par_level: fields.par_level.optional(),
    shelf_life_days: fields.shelf_life_days,
    supplier_id: fields.supplier_id,
    is_active: z.boolean().optional(),
  })
  .strict()
  .refine(parLevelNotBelowThreshold, parLevelRefinement);

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
