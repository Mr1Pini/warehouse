import { z } from "zod";

const incomingItemSchema = z
  .object({
    product_id: z.string().uuid("Некоректний ідентифікатор товару"),
    ordered_quantity: z.number().int().positive("Замовлена кількість має бути більшою за 0"),
    quantity: z.number().int().nonnegative("Прийнята кількість не може бути від'ємною"),
    price: z.number().positive("Ціна має бути додатною").optional(),
  })
  .strict();

const outgoingItemSchema = z
  .object({
    product_id: z.string().uuid("Некоректний ідентифікатор товару"),
    quantity: z.number().int().positive("Кількість має бути більшою за 0"),
    price: z.number().positive("Ціна має бути додатною").optional(),
  })
  .strict();

// .strict() гарантує вимогу розділу 4.1: supplier_id приймається лише для INCOMING,
// reason — лише для WRITE_OFF, client_name — лише для OUTGOING.
export const createIncomingSchema = z
  .object({
    supplier_id: z.string().uuid("Оберіть постачальника"),
    items: z.array(incomingItemSchema).min(1, "Накладна має містити щонайменше одну позицію"),
  })
  .strict();

export const createOutgoingSchema = z
  .object({
    client_name: z.string().min(1, "Вкажіть клієнта"),
    items: z.array(outgoingItemSchema).min(1, "Накладна має містити щонайменше одну позицію"),
  })
  .strict();

export const createWriteOffSchema = z
  .object({
    reason: z.string().min(1, "Причина списання обов'язкова"),
    items: z.array(outgoingItemSchema).min(1, "Накладна має містити щонайменше одну позицію"),
  })
  .strict();

export type CreateIncomingInput = z.infer<typeof createIncomingSchema>;
export type CreateOutgoingInput = z.infer<typeof createOutgoingSchema>;
export type CreateWriteOffInput = z.infer<typeof createWriteOffSchema>;
