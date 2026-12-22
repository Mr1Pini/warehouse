import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import { AppError } from "./errorHandler";

export interface JwtPayload {
  userId: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export const JWT_ALGORITHM = "HS256";

const BEARER_PREFIX = "Bearer ";
const EXPIRED_SESSION_MESSAGE = "Сесія завершилась, увійдіть знову";

function hasUserId(payload: unknown): payload is Pick<JwtPayload, "userId"> {
  return typeof payload === "object" && payload !== null && "userId" in payload && typeof payload.userId === "string";
}

function decodeToken(token: string): unknown {
  try {
    return jwt.verify(token, env.JWT_SECRET, { algorithms: [JWT_ALGORITHM] });
  } catch {
    throw new AppError(401, EXPIRED_SESSION_MESSAGE);
  }
}

function verifiedUserId(token: string): string {
  const payload = decodeToken(token);
  if (!hasUserId(payload)) {
    throw new AppError(401, EXPIRED_SESSION_MESSAGE);
  }
  return payload.userId;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith(BEARER_PREFIX)) {
      throw new AppError(401, "Потрібно увійти в систему");
    }

    const userId = verifiedUserId(header.slice(BEARER_PREFIX.length));
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, is_active: true },
    });

    if (!user?.is_active) {
      throw new AppError(401, "Обліковий запис неактивний");
    }

    req.user = { userId: user.id, role: user.role };
    next();
  } catch (err) {
    next(err);
  }
}
