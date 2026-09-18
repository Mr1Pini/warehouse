import { z } from "zod";

export const createSupplierSchema = z.object({
  name: z.string().min(1, "Назва обов'язкова"),
  contact_info: z.string().optional().nullable(),
});

export const updateSupplierSchema = z.object({
  name: z.string().min(1, "Назва обов'язкова").optional(),
  contact_info: z.string().optional().nullable(),
});

export type CreateSupplierInput = z.infer<typeof createSupplierSchema>;
export type UpdateSupplierInput = z.infer<typeof updateSupplierSchema>;
