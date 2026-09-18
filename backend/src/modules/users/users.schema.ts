import { z } from "zod";

export const createUserSchema = z.object({
  full_name: z.string().min(2, "Ім'я має містити щонайменше 2 символи"),
  email: z.string().email("Некоректний email"),
  password: z.string().min(8, "Пароль має містити щонайменше 8 символів"),
  role: z.enum(["ADMIN", "MANAGER", "STOREKEEPER"]),
});

export const updateUserSchema = z.object({
  full_name: z.string().min(2, "Ім'я має містити щонайменше 2 символи").optional(),
  email: z.string().email("Некоректний email").optional(),
  password: z.string().min(8, "Пароль має містити щонайменше 8 символів").optional(),
  role: z.enum(["ADMIN", "MANAGER", "STOREKEEPER"]).optional(),
  is_active: z.boolean().optional(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
