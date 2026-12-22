import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { ADMIN_ONLY, MANAGEMENT, requireRole } from "../../middleware/requireRole";
import {
  exportDeficitHandler,
  exportInventoryHandler,
  exportLabelsHandler,
  exportOrderHandler,
  exportPersonnelHandler,
  exportSalesHandler,
  exportStockHandler,
  exportTransactionHandler,
} from "./reports.controller";

const router = Router();
const management = [authenticate, requireRole(MANAGEMENT)];

router.get("/transactions/:id/export", authenticate, exportTransactionHandler);
router.get("/inventory/sessions/:id/export", authenticate, exportInventoryHandler);
router.get("/purchase-orders/:id/export", authenticate, exportOrderHandler);
router.get("/reports/deficit/export", management, exportDeficitHandler);
router.get("/reports/labels/export", management, exportLabelsHandler);
router.get("/reports/stock/export", management, exportStockHandler);
router.get("/reports/sales/export", management, exportSalesHandler);
router.get("/reports/personnel/export", authenticate, requireRole(ADMIN_ONLY), exportPersonnelHandler);

export default router;
