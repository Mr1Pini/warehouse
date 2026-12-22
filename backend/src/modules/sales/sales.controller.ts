import { asString, asyncHandler } from "../../lib/http";
import * as salesService from "./sales.service";

export const previewSaleHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await salesService.previewSale(req.body.items));
});

export const createSaleHandler = asyncHandler(async (req, res) => {
  res.status(201).json(await salesService.createSale(req.user!.userId, req.body));
});

export const listSalesHandler = asyncHandler(async (req, res) => {
  res.status(200).json(
    await salesService.listSales({
      from: asString(req.query.from),
      to: asString(req.query.to),
      user_id: asString(req.query.user_id),
      page: asString(req.query.page),
    }),
  );
});

export const getSaleHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await salesService.getSaleById(req.params.id));
});
