import bcrypt from "bcrypt";
import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";
import { CreateUserInput, UpdateUserInput } from "./users.schema";

const SALT_ROUNDS = 10;

const publicSelect = {
  id: true,
  full_name: true,
  email: true,
  role: true,
  is_active: true,
  created_at: true,
} satisfies Prisma.UserSelect;

export async function listUsers() {
  return prisma.user.findMany({ select: publicSelect, orderBy: { created_at: "asc" } });
}

export async function getUserById(id: string) {
  const user = await prisma.user.findUnique({ where: { id }, select: publicSelect });
  if (!user) {
    throw new AppError(404, "Користувача не знайдено");
  }
  return user;
}

export async function createUser(input: CreateUserInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new AppError(400, "Користувач з таким email вже існує");
  }

  const password_hash = await bcrypt.hash(input.password, SALT_ROUNDS);

  return prisma.user.create({
    data: {
      full_name: input.full_name,
      email: input.email,
      password_hash,
      role: input.role,
    },
    select: publicSelect,
  });
}

export async function updateUser(id: string, input: UpdateUserInput) {
  await getUserById(id);

  if (input.email) {
    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing && existing.id !== id) {
      throw new AppError(400, "Користувач з таким email вже існує");
    }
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

  return prisma.user.update({ where: { id }, data, select: publicSelect });
}
