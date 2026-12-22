import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { validate } from "../../middleware/validate";
import { createSaleSchema, previewSaleSchema } from "./sales.schema";
import { createSaleHandler, getSaleHandler, listSalesHandler, previewSaleHandler } from "./sales.controller";

const router = Router();

router.use(authenticate);

router.get("/", listSalesHandler);
router.post("/preview", validate(previewSaleSchema), previewSaleHandler);
router.post("/", validate(createSaleSchema), createSaleHandler);
router.get("/:id", getSaleHandler);

export default router;
