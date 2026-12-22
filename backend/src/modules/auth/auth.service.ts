import bcrypt from "bcrypt";
import jwt, { SignOptions } from "jsonwebtoken";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";
import { JWT_ALGORITHM, JwtPayload } from "../../middleware/authenticate";
import { publicUserSelect } from "../users";
import { LoginInput } from "./auth.schema";

const TIMING_GUARD_HASH = "$2b$10$ADviE/Hq1F6GU2QuelRlWOxpTAGhAN6Dnb4f.lwmvLYoOPzMqedeW";

function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    algorithm: JWT_ALGORITHM,
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  });
}

export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const passwordMatches = await bcrypt.compare(input.password, user?.password_hash ?? TIMING_GUARD_HASH);
  if (!user || !passwordMatches || !user.is_active) {
    throw new AppError(401, "Невірний email або пароль");
  }

  return {
    token: signToken({ userId: user.id, role: user.role }),
    user: { id: user.id, full_name: user.full_name, email: user.email, role: user.role },
  };
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: publicUserSelect });
  if (!user) {
    throw new AppError(404, "Користувача не знайдено");
  }
  return user;
}
