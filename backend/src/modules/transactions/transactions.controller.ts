import { NextFunction, Request, Response } from "express";
import * as transactionsService from "./transactions.service";

export async function createIncomingHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const transaction = await transactionsService.createIncoming(req.user!.userId, req.body);
    res.status(201).json(transaction);
  } catch (err) {
    next(err);
  }
}

export async function createOutgoingHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const transaction = await transactionsService.createOutgoing(req.user!.userId, req.body);
    res.status(201).json(transaction);
  } catch (err) {
    next(err);
  }
}

export async function createWriteOffHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const transaction = await transactionsService.createWriteOff(req.user!.userId, req.body);
    res.status(201).json(transaction);
  } catch (err) {
    next(err);
  }
}

export async function listTransactionsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const asString = (value: unknown) => (typeof value === "string" ? value : undefined);
    const result = await transactionsService.listTransactions({
      from: asString(req.query.from),
      to: asString(req.query.to),
      type: asString(req.query.type),
      search: asString(req.query.search),
      product_id: asString(req.query.product_id),
      page: asString(req.query.page),
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getTransactionHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const transaction = await transactionsService.getTransactionById(req.params.id);
    res.status(200).json(transaction);
  } catch (err) {
    next(err);
  }
}
