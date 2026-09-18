import { z } from "zod";

export const createCheckSchema = z
  .object({
    product_id: z.string().uuid("Оберіть товар"),
    actual_qty: z.number().int().nonnegative("Фактична кількість не може бути від'ємною"),
  })
  .strict();

export type CreateCheckInput = z.infer<typeof createCheckSchema>;
