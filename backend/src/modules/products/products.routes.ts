import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { MANAGEMENT, requireRole } from "../../middleware/requireRole";
import { validate } from "../../middleware/validate";
import { createProductSchema, updateProductSchema } from "./products.schema";
import {
  assignBarcodeHandler,
  createProductHandler,
  getProductByBarcodeHandler,
  getMovementHandler,
  getProductHandler,
  listCategoriesHandler,
  listExpiringHandler,
  listProductsHandler,
  updateProductHandler,
} from "./products.controller";

const router = Router();

router.use(authenticate);

router.get("/", listProductsHandler);
router.get("/categories", listCategoriesHandler);
router.get("/expiring", listExpiringHandler);
router.get("/barcode/:barcode", getProductByBarcodeHandler);
router.get("/:id", getProductHandler);
router.get("/:id/movement", getMovementHandler);
router.post("/:id/barcode", requireRole(MANAGEMENT), assignBarcodeHandler);
router.post("/", requireRole(MANAGEMENT), validate(createProductSchema), createProductHandler);
router.patch("/:id", requireRole(MANAGEMENT), validate(updateProductSchema), updateProductHandler);

export default router;
