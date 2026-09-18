import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { requireRole } from "../../middleware/requireRole";
import { validate } from "../../middleware/validate";
import { createProductSchema, updateProductSchema } from "./products.schema";
import {
  createProductHandler,
  getProductHandler,
  listProductsHandler,
  updateProductHandler,
} from "./products.controller";

const router = Router();

router.use(authenticate);

// Читання — усі автентифіковані ролі
router.get("/", listProductsHandler);
router.get("/:id", getProductHandler);

// Запис — лише ADMIN/MANAGER
router.post("/", requireRole(["ADMIN", "MANAGER"]), validate(createProductSchema), createProductHandler);
router.patch("/:id", requireRole(["ADMIN", "MANAGER"]), validate(updateProductSchema), updateProductHandler);

export default router;
