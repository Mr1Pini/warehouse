import { NextFunction, Request, Response } from "express";
import { Role } from "@prisma/client";
import { AppError } from "./errorHandler";

export const ADMIN_ONLY: Role[] = [Role.ADMIN];
export const MANAGEMENT: Role[] = [Role.ADMIN, Role.MANAGER];
export const ALL_ROLES: Role[] = Object.values(Role);

export function requireRole(allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, "Потрібно увійти в систему"));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, "Недостатньо прав для цієї дії"));
    }

    next();
  };
}
