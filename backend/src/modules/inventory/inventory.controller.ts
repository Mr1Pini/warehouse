import { NextFunction, Request, Response } from "express";
import * as inventoryService from "./inventory.service";

export async function getExpectedHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await inventoryService.getExpectedQuantity(req.params.id);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function createCheckHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const check = await inventoryService.createCheck(req.user!.userId, req.body);
    res.status(201).json(check);
  } catch (err) {
    next(err);
  }
}

export async function listChecksHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const asString = (value: unknown) => (typeof value === "string" ? value : undefined);
    const result = await inventoryService.listChecks({
      product_id: asString(req.query.product_id),
      from: asString(req.query.from),
      to: asString(req.query.to),
      page: asString(req.query.page),
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
