import { z } from "zod";
import { money, positiveQuantity } from "../../lib/quantities";
import { uniqueProducts } from "../../lib/validation";

const recipeSchema = z
  .array(
    z
      .object({
        product_id: z.string().uuid("Некоректний інгредієнт"),
        quantity: positiveQuantity,
      })
      .strict(),
  )
  .min(1, "Техкарта має містити хоча б один інгредієнт")
  .refine(uniqueProducts, "Інгредієнт у техкарті не може повторюватись");

const name = z.string().trim().min(1, "Назва обов'язкова").max(80, "Назва задовга");
const category = z.string().trim().min(1, "Категорія обов'язкова");

export const createMenuItemSchema = z
  .object({ name, category, price: money, is_active: z.boolean().optional(), recipe: recipeSchema })
  .strict();

export const updateMenuItemSchema = z
  .object({
    name: name.optional(),
    category: category.optional(),
    price: money.optional(),
    is_active: z.boolean().optional(),
    recipe: recipeSchema.optional(),
  })
  .strict();

export type RecipeInput = z.infer<typeof recipeSchema>;
export type CreateMenuItemInput = z.infer<typeof createMenuItemSchema>;
export type UpdateMenuItemInput = z.infer<typeof updateMenuItemSchema>;
