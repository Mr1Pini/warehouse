import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { MANAGEMENT, requireRole } from "../../middleware/requireRole";
import { validate } from "../../middleware/validate";
import { createMenuItemSchema, updateMenuItemSchema } from "./menu.schema";
import { createMenuItemHandler, getMenuItemHandler, listMenuHandler, updateMenuItemHandler } from "./menu.controller";

const router = Router();

router.use(authenticate);

router.get("/", listMenuHandler);
router.get("/:id", getMenuItemHandler);
router.post("/", requireRole(MANAGEMENT), validate(createMenuItemSchema), createMenuItemHandler);
router.patch("/:id", requireRole(MANAGEMENT), validate(updateMenuItemSchema), updateMenuItemHandler);

export default router;
