import { z } from "zod";
import { expiryDateField } from "../../lib/dates";
import { money, nonNegativeQuantity, positiveQuantity } from "../../lib/quantities";
import { productIdField, uniqueProducts } from "../../lib/validation";

const DUPLICATE_MESSAGE = "Позиція не може повторюватись у замовленні";
const MAX_NOTE_LENGTH = 300;

const orderItemsSchema = z
  .array(z.object({ product_id: productIdField, quantity: positiveQuantity, price: money.optional() }).strict())
  .min(1, "Додайте хоча б одну позицію")
  .refine(uniqueProducts, DUPLICATE_MESSAGE);

const note = z.string().trim().max(MAX_NOTE_LENGTH, "Примітка задовга").optional();

export const createOrderSchema = z
  .object({ supplier_id: z.string().uuid("Оберіть постачальника"), note, items: orderItemsSchema })
  .strict();

export const updateOrderSchema = z.object({ note, items: orderItemsSchema.optional() }).strict();

export const generateOrdersSchema = z
  .object({ supplier_ids: z.array(z.string().uuid()).optional() })
  .strict();

export const receiveOrderSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            product_id: productIdField,
            quantity: nonNegativeQuantity,
            price: money.optional(),
            expires_on: expiryDateField.optional(),
          })
          .strict(),
      )
      .min(1, "Вкажіть отриману кількість")
      .refine(uniqueProducts, DUPLICATE_MESSAGE),
  })
  .strict();

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;
export type GenerateOrdersInput = z.infer<typeof generateOrdersSchema>;
export type ReceiveOrderInput = z.infer<typeof receiveOrderSchema>;
