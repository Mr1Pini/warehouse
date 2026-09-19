import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { requireRole } from "../../middleware/requireRole";
import { exportDeficitHandler, exportTurnoverHandler } from "./reports.controller";

const router = Router();

// Зведені звіти — ADMIN/MANAGER (RBAC-матриця, розділ 5).
// Експорт окремої накладної живе в /transactions/:id/export, бо доступний і комірнику.
router.use(authenticate, requireRole(["ADMIN", "MANAGER"]));

router.get("/deficit/export", exportDeficitHandler);
router.get("/turnover/export", exportTurnoverHandler);

export default router;
