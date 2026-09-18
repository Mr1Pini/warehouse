import { z } from "zod";

export const createProductSchema = z.object({
  sku: z.string().min(1, "SKU обов'язковий"),
  name: z.string().min(1, "Назва обов'язкова"),
  category: z.string().min(1, "Категорія обов'язкова"),
  purchase_price: z.number().positive("Закупівельна ціна має бути додатною"),
  selling_price: z.number().positive("Ціна продажу має бути додатною"),
  min_threshold: z.number().int().nonnegative("Поріг не може бути від'ємним").default(0),
  supplier_id: z.string().uuid().optional().nullable(),
});

export const updateProductSchema = z.object({
  sku: z.string().min(1, "SKU обов'язковий").optional(),
  name: z.string().min(1, "Назва обов'язкова").optional(),
  category: z.string().min(1, "Категорія обов'язкова").optional(),
  purchase_price: z.number().positive("Закупівельна ціна має бути додатною").optional(),
  selling_price: z.number().positive("Ціна продажу має бути додатною").optional(),
  min_threshold: z.number().int().nonnegative("Поріг не може бути від'ємним").optional(),
  supplier_id: z.string().uuid().optional().nullable(),
  is_active: z.boolean().optional(),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
