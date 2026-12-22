import { z } from "zod";
import { nonNegativeQuantity } from "../../lib/quantities";
import { productIdField, uniqueProducts } from "../../lib/validation";

const MAX_NOTE_LENGTH = 200;

export const createSessionSchema = z
  .object({
    note: z.string().trim().max(MAX_NOTE_LENGTH, "Примітка задовга").optional(),
    counts: z
      .array(
        z
          .object({
            product_id: productIdField,
            actual_qty: nonNegativeQuantity,
            expected_qty: nonNegativeQuantity.optional(),
          })
          .strict(),
      )
      .min(1, "Внесіть фактичний залишок хоча б однієї позиції")
      .refine(uniqueProducts, "Позиція не може повторюватись в одній інвентаризації"),
  })
  .strict();

export type CreateSessionInput = z.infer<typeof createSessionSchema>;
