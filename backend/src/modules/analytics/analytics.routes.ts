import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { MANAGEMENT, requireRole } from "../../middleware/requireRole";
import {
  lossesHandler,
  purchasesTrendHandler,
  salesTrendHandler,
  staleProductsHandler,
  stockForecastHandler,
  summaryHandler,
  suppliersRatingHandler,
  topDrinksHandler,
} from "./analytics.controller";

const router = Router();
const management = requireRole(MANAGEMENT);

router.use(authenticate);

router.get("/stock-forecast", stockForecastHandler);
router.get("/summary", management, summaryHandler);
router.get("/sales-trend", management, salesTrendHandler);
router.get("/purchases-trend", management, purchasesTrendHandler);
router.get("/top-drinks", management, topDrinksHandler);
router.get("/stale-products", management, staleProductsHandler);
router.get("/losses", management, lossesHandler);
router.get("/suppliers-rating", management, suppliersRatingHandler);

export default router;
