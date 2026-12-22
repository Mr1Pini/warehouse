import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { ADMIN_ONLY, requireRole } from "../../middleware/requireRole";
import { validate } from "../../middleware/validate";
import { createUserSchema, updateUserSchema } from "./users.schema";
import { createUserHandler, getUserHandler, listUsersHandler, updateUserHandler } from "./users.controller";

const router = Router();

router.use(authenticate, requireRole(ADMIN_ONLY));

router.get("/", listUsersHandler);
router.get("/:id", getUserHandler);
router.post("/", validate(createUserSchema), createUserHandler);
router.patch("/:id", validate(updateUserSchema), updateUserHandler);

export default router;
