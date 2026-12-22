import { z } from "zod";

const name = z.string().trim().min(1, "Назва обов'язкова");
const contactInfo = z.string().trim().max(500, "Контакти задовгі").optional().nullable();

export const createSupplierSchema = z.object({ name, contact_info: contactInfo }).strict();

export const updateSupplierSchema = z.object({ name: name.optional(), contact_info: contactInfo }).strict();

export type CreateSupplierInput = z.infer<typeof createSupplierSchema>;
export type UpdateSupplierInput = z.infer<typeof updateSupplierSchema>;
