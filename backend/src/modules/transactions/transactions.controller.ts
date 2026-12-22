import { asString, asyncHandler } from "../../lib/http";
import * as transactionsService from "./transactions.service";

export const createIncomingHandler = asyncHandler(async (req, res) => {
  res.status(201).json(await transactionsService.createIncoming(req.user!.userId, req.body));
});

export const createWriteOffHandler = asyncHandler(async (req, res) => {
  res.status(201).json(await transactionsService.createWriteOff(req.user!.userId, req.body));
});

export const listTransactionsHandler = asyncHandler(async (req, res) => {
  res.status(200).json(
    await transactionsService.listTransactions({
      from: asString(req.query.from),
      to: asString(req.query.to),
      type: asString(req.query.type),
      search: asString(req.query.search),
      product_id: asString(req.query.product_id),
      user_id: asString(req.query.user_id),
      page: asString(req.query.page),
    }),
  );
});

export const getTransactionHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await transactionsService.getTransactionById(req.params.id));
});
