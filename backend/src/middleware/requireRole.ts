import { NextFunction, Request, Response } from "express";
import { Role } from "@prisma/client";
import { AppError } from "./errorHandler";

export function requireRole(allowedRoles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, "Токен відсутній"));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, "Недостатньо прав для цієї дії"));
    }

    next();
  };
}
