import { z } from "zod";

export const registerSchema = z.object({
  full_name: z.string().min(2, "Ім'я має містити щонайменше 2 символи"),
  email: z.string().email("Некоректний email"),
  password: z.string().min(8, "Пароль має містити щонайменше 8 символів"),
  role: z.enum(["ADMIN", "MANAGER", "STOREKEEPER"]),
});

export const loginSchema = z.object({
  email: z.string().email("Некоректний email"),
  password: z.string().min(1, "Пароль обов'язковий"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
