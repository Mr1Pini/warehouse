import { z } from "zod";
import { hasUniqueValues } from "../../lib/validation";

const MAX_PORTIONS_PER_LINE = 1000;

export const saleItemsSchema = z
  .array(
    z
      .object({
        menu_item_id: z.string().uuid("Некоректний напій"),
        quantity: z
          .number({ invalid_type_error: "Кількість має бути числом" })
          .int("Кількість порцій має бути цілою")
          .positive("Кількість порцій має бути більшою за 0")
          .max(MAX_PORTIONS_PER_LINE, `Не більше ${MAX_PORTIONS_PER_LINE} порцій в одному рядку`),
      })
      .strict(),
  )
  .min(1, "Додайте хоча б один напій")
  .refine(
    hasUniqueValues((item: { menu_item_id: string }) => item.menu_item_id),
    "Напій не може повторюватись у продажу",
  );

export const previewSaleSchema = z.object({ items: saleItemsSchema }).strict();

export const createSaleSchema = z
  .object({
    items: saleItemsSchema,
    note: z.string().trim().max(200, "Примітка задовга").optional(),
  })
  .strict();

export type SaleItemsInput = z.infer<typeof saleItemsSchema>;
export type CreateSaleInput = z.infer<typeof createSaleSchema>;
