import { asString, asyncHandler } from "../../lib/http";
import * as analyticsService from "./analytics.service";

export const summaryHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await analyticsService.getSummary({ from: asString(req.query.from), to: asString(req.query.to) }));
});

export const salesTrendHandler = asyncHandler(async (req, res) => {
  res.status(200).json(
    await analyticsService.getSalesTrend({
      from: asString(req.query.from),
      to: asString(req.query.to),
      groupBy: asString(req.query.groupBy),
    }),
  );
});

export const purchasesTrendHandler = asyncHandler(async (req, res) => {
  res.status(200).json(
    await analyticsService.getPurchasesTrend({
      from: asString(req.query.from),
      to: asString(req.query.to),
      groupBy: asString(req.query.groupBy),
    }),
  );
});

export const topDrinksHandler = asyncHandler(async (req, res) => {
  res.status(200).json(
    await analyticsService.getTopDrinks({
      from: asString(req.query.from),
      to: asString(req.query.to),
      limit: asString(req.query.limit),
    }),
  );
});

export const stockForecastHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await analyticsService.getStockForecast({ days: asString(req.query.days) }));
});

export const staleProductsHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await analyticsService.getStaleProducts({ days: asString(req.query.days) }));
});

export const lossesHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await analyticsService.getLosses({ from: asString(req.query.from), to: asString(req.query.to) }));
});

export const suppliersRatingHandler = asyncHandler(async (_req, res) => {
  res.status(200).json(await analyticsService.getSuppliersRating());
});
