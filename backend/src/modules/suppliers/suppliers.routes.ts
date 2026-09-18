import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { requireRole } from "../../middleware/requireRole";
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

// Читання — усі автентифіковані ролі
router.get("/", listSuppliersHandler);
router.get("/:id", getSupplierHandler);

// Запис — лише ADMIN/MANAGER
router.post("/", requireRole(["ADMIN", "MANAGER"]), validate(createSupplierSchema), createSupplierHandler);
router.patch("/:id", requireRole(["ADMIN", "MANAGER"]), validate(updateSupplierSchema), updateSupplierHandler);
router.delete("/:id", requireRole(["ADMIN", "MANAGER"]), deleteSupplierHandler);

export default router;
