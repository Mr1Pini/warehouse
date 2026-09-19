import { NextFunction, Request, Response } from "express";
import * as analyticsService from "./analytics.service";

const asString = (value: unknown) => (typeof value === "string" ? value : undefined);

export async function topProductsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await analyticsService.getTopProducts({
      from: asString(req.query.from),
      to: asString(req.query.to),
      limit: asString(req.query.limit),
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function staleProductsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await analyticsService.getStaleProducts({ days: asString(req.query.days) });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function salesTrendHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await analyticsService.getSalesTrend({
      from: asString(req.query.from),
      to: asString(req.query.to),
      groupBy: asString(req.query.groupBy),
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function expensesTrendHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await analyticsService.getExpensesTrend({
      from: asString(req.query.from),
      to: asString(req.query.to),
      groupBy: asString(req.query.groupBy),
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function marginHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await analyticsService.getMargin();
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function financialSummaryHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await analyticsService.getFinancialSummary({
      from: asString(req.query.from),
      to: asString(req.query.to),
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function suppliersRatingHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await analyticsService.getSuppliersRating();
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
