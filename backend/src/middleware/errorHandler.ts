import { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";

export class AppError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  // Страховка на випадок, якщо унікальність/існування запису не було перевірено
  // заздалегідь на рівні сервісу — щоб віддати 400/404 замість голого 500.
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(", ") : "поле";
      return res.status(400).json({ error: `Значення поля "${target}" має бути унікальним` });
    }
    if (err.code === "P2025") {
      return res.status(404).json({ error: "Запис не знайдено" });
    }
  }

  console.error(err);
  return res.status(500).json({ error: "Внутрішня помилка сервера" });
}
