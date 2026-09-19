import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { requireRole } from "../../middleware/requireRole";
import { validate } from "../../middleware/validate";
import {
  createIncomingSchema,
  createOutgoingSchema,
  createWriteOffSchema,
} from "./transactions.schema";
import {
  createIncomingHandler,
  createOutgoingHandler,
  createWriteOffHandler,
  getTransactionHandler,
  listTransactionsHandler,
} from "./transactions.controller";
import { exportInvoiceHandler } from "../reports/reports.controller";

const router = Router();

router.use(authenticate);

// Прихід / Продаж / Списання доступні всім ролям (RBAC-матриця, розділ 5)
const allRoles = requireRole(["ADMIN", "MANAGER", "STOREKEEPER"]);

router.get("/", listTransactionsHandler);
router.post("/incoming", allRoles, validate(createIncomingSchema), createIncomingHandler);
router.post("/outgoing", allRoles, validate(createOutgoingSchema), createOutgoingHandler);
router.post("/write-off", allRoles, validate(createWriteOffSchema), createWriteOffHandler);
router.get("/:id", getTransactionHandler);
router.get("/:id/export", exportInvoiceHandler);

export default router;
