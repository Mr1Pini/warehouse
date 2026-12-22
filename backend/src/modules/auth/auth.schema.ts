import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Некоректний email"),
  password: z.string().min(1, "Пароль обов'язковий"),
});

export type LoginInput = z.infer<typeof loginSchema>;
