import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { requireRole } from "../../middleware/requireRole";
import {
  exportActiveProductsHandler,
  exportDeficitHandler,
  exportPersonnelHandler,
  exportTurnoverHandler,
} from "./reports.controller";

const router = Router();

// Зведені звіти — ADMIN/MANAGER (RBAC-матриця, розділ 5).
// Експорт окремої накладної живе в /transactions/:id/export, бо доступний і комірнику.
router.use(authenticate, requireRole(["ADMIN", "MANAGER"]));

router.get("/deficit/export", exportDeficitHandler);
router.get("/products/export", exportActiveProductsHandler);
router.get("/turnover/export", exportTurnoverHandler);
// Звіт про персонал звужений до ADMIN: він читає список користувачів,
// а керування/перегляд користувачів — ADMIN-only (розділ 5).
router.get("/personnel/export", requireRole(["ADMIN"]), exportPersonnelHandler);

export default router;
