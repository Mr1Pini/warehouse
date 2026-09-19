import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { requireRole } from "../../middleware/requireRole";
import {
  expensesTrendHandler,
  financialSummaryHandler,
  marginHandler,
  salesTrendHandler,
  staleProductsHandler,
  suppliersRatingHandler,
  topProductsHandler,
} from "./analytics.controller";

const router = Router();

// Аналітика / товарообіг — лише ADMIN/MANAGER (RBAC-матриця, розділ 5)
router.use(authenticate, requireRole(["ADMIN", "MANAGER"]));

router.get("/top-products", topProductsHandler);
router.get("/stale-products", staleProductsHandler);
router.get("/sales-trend", salesTrendHandler);
router.get("/expenses-trend", expensesTrendHandler);
router.get("/margin", marginHandler);
router.get("/financial-summary", financialSummaryHandler);
router.get("/suppliers-rating", suppliersRatingHandler);

export default router;
