import bcrypt from "bcrypt";
import { Prisma, Role } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";
import { CreateUserInput, UpdateUserInput } from "./users.schema";

const SALT_ROUNDS = 10;

export const publicUserSelect = {
  id: true,
  full_name: true,
  email: true,
  role: true,
  is_active: true,
  created_at: true,
} satisfies Prisma.UserSelect;

export async function listUsers() {
  return prisma.user.findMany({ select: publicUserSelect, orderBy: [{ is_active: "desc" }, { full_name: "asc" }] });
}

export async function getUserById(id: string) {
  const user = await prisma.user.findUnique({ where: { id }, select: publicUserSelect });
  if (!user) {
    throw new AppError(404, "Користувача не знайдено");
  }
  return user;
}

async function ensureEmailFree(email: string, exceptId?: string) {
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing && existing.id !== exceptId) {
    throw new AppError(409, "Користувач з таким email вже існує");
  }
}

export async function createUser(input: CreateUserInput) {
  await ensureEmailFree(input.email);

  return prisma.user.create({
    data: {
      full_name: input.full_name,
      email: input.email,
      password_hash: await bcrypt.hash(input.password, SALT_ROUNDS),
      role: input.role,
    },
    select: publicUserSelect,
  });
}

export async function updateUser(currentUserId: string, id: string, input: UpdateUserInput) {
  await getUserById(id);

  if (id === currentUserId && (input.is_active === false || (input.role && input.role !== Role.ADMIN))) {
    throw new AppError(400, "Не можна деактивувати власний обліковий запис або змінити собі роль");
  }

  if (input.email) {
    await ensureEmailFree(input.email, id);
  }

  const data: Prisma.UserUpdateInput = {
    full_name: input.full_name,
    email: input.email,
    role: input.role,
    is_active: input.is_active,
  };

  if (input.password) {
    data.password_hash = await bcrypt.hash(input.password, SALT_ROUNDS);
  }

  return prisma.user.update({ where: { id }, data, select: publicUserSelect });
}
