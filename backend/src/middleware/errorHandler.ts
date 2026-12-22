import { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";

export class AppError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

interface ErrorReply {
  status: number;
  message: string;
}

interface ExposedHttpError extends Error {
  status: number;
}

const INTERNAL_ERROR: ErrorReply = { status: 500, message: "Внутрішня помилка сервера" };
const DEFAULT_REQUEST_ERROR = "Некоректний запит";

const requestErrorMessages: Partial<Record<number, string>> = {
  413: "Тіло запиту завелике",
  415: "Непідтримуване кодування тіла запиту",
};

function uniqueTarget(error: Prisma.PrismaClientKnownRequestError): string {
  const target = error.meta?.target;
  return Array.isArray(target) ? target.join(", ") : "поле";
}

const prismaErrors: Partial<Record<string, (error: Prisma.PrismaClientKnownRequestError) => ErrorReply>> = {
  P2002: (error) => ({ status: 409, message: `Значення поля "${uniqueTarget(error)}" вже використовується` }),
  P2025: () => ({ status: 404, message: "Запис не знайдено" }),
  P2003: () => ({ status: 409, message: "Запис використовується в інших документах" }),
};

function isExposedRequestError(err: unknown): err is ExposedHttpError {
  return err instanceof Error && "expose" in err && err.expose === true && "status" in err && typeof err.status === "number";
}

function replyFor(err: unknown): ErrorReply | undefined {
  if (err instanceof AppError) {
    return { status: err.statusCode, message: err.message };
  }
  if (err instanceof SyntaxError && "body" in err) {
    return { status: 400, message: "Некоректний JSON у тілі запиту" };
  }
  if (isExposedRequestError(err)) {
    return { status: err.status, message: requestErrorMessages[err.status] ?? DEFAULT_REQUEST_ERROR };
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    return prismaErrors[err.code]?.(err);
  }
  return undefined;
}

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction) {
  next(new AppError(404, "Маршрут не знайдено"));
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  const reply = replyFor(err);
  if (reply) {
    return res.status(reply.status).json({ error: reply.message });
  }
  console.error(err);
  return res.status(INTERNAL_ERROR.status).json({ error: INTERNAL_ERROR.message });
}
