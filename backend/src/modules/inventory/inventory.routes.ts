import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { requireRole } from "../../middleware/requireRole";
import { validate } from "../../middleware/validate";
import { createCheckSchema } from "./inventory.schema";
import {
  createCheckHandler,
  getExpectedHandler,
  listChecksHandler,
} from "./inventory.controller";

const router = Router();

router.use(authenticate);

router.get("/products/:id/expected", getExpectedHandler);
router.get("/checks", listChecksHandler);

// Інвентаризація доступна всім ролям (RBAC-матриця, розділ 5)
router.post(
  "/checks",
  requireRole(["ADMIN", "MANAGER", "STOREKEEPER"]),
  validate(createCheckSchema),
  createCheckHandler,
);

export default router;
