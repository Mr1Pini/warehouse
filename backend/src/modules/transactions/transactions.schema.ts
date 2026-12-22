import { z } from "zod";
import { expiryDateField } from "../../lib/dates";
import { money, nonNegativeQuantity, positiveQuantity } from "../../lib/quantities";
import { productIdField, uniqueProducts } from "../../lib/validation";

const DUPLICATE_MESSAGE = "Кожна позиція має бути в документі лише один раз";
const EMPTY_MESSAGE = "Додайте хоча б одну позицію";
const MAX_REASON_LENGTH = 200;

const incomingItemSchema = z
  .object({
    product_id: productIdField,
    ordered_quantity: positiveQuantity,
    quantity: nonNegativeQuantity,
    price: money.optional(),
    expires_on: expiryDateField.optional(),
  })
  .strict();

export const createIncomingSchema = z
  .object({
    supplier_id: z.string().uuid("Оберіть постачальника"),
    items: z.array(incomingItemSchema).min(1, EMPTY_MESSAGE).refine(uniqueProducts, DUPLICATE_MESSAGE),
  })
  .strict();

export const createWriteOffSchema = z
  .object({
    reason: z.string().trim().min(1, "Вкажіть причину списання").max(MAX_REASON_LENGTH, "Причина задовга"),
    items: z
      .array(z.object({ product_id: productIdField, quantity: positiveQuantity }).strict())
      .min(1, EMPTY_MESSAGE)
      .refine(uniqueProducts, DUPLICATE_MESSAGE),
  })
  .strict();

export type CreateIncomingInput = z.infer<typeof createIncomingSchema>;
export type CreateWriteOffInput = z.infer<typeof createWriteOffSchema>;
