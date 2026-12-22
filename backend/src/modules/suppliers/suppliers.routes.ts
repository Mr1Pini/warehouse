import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { MANAGEMENT, requireRole } from "../../middleware/requireRole";
import { validate } from "../../middleware/validate";
import { createSupplierSchema, updateSupplierSchema } from "./suppliers.schema";
import {
  createSupplierHandler,
  deleteSupplierHandler,
  getSupplierHandler,
  listSuppliersHandler,
  updateSupplierHandler,
} from "./suppliers.controller";

const router = Router();

router.use(authenticate);

router.get("/", listSuppliersHandler);
router.get("/:id", getSupplierHandler);
router.post("/", requireRole(MANAGEMENT), validate(createSupplierSchema), createSupplierHandler);
router.patch("/:id", requireRole(MANAGEMENT), validate(updateSupplierSchema), updateSupplierHandler);
router.delete("/:id", requireRole(MANAGEMENT), deleteSupplierHandler);

export default router;
