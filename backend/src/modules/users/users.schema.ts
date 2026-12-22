import { Role } from "@prisma/client";
import { z } from "zod";

const MIN_PASSWORD_LENGTH = 8;
const MIN_NAME_LENGTH = 2;

const roleSchema = z.nativeEnum(Role);
const email = z.string().trim().toLowerCase().email("Некоректний email");
const password = z.string().min(MIN_PASSWORD_LENGTH, `Пароль має містити щонайменше ${MIN_PASSWORD_LENGTH} символів`);
const fullName = z.string().trim().min(MIN_NAME_LENGTH, `Ім'я має містити щонайменше ${MIN_NAME_LENGTH} символи`);

export const createUserSchema = z
  .object({ full_name: fullName, email, password, role: roleSchema })
  .strict();

export const updateUserSchema = z
  .object({
    full_name: fullName.optional(),
    email: email.optional(),
    password: password.optional(),
    role: roleSchema.optional(),
    is_active: z.boolean().optional(),
  })
  .strict();

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
