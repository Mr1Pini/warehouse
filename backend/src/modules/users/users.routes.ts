import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { requireRole } from "../../middleware/requireRole";
import { validate } from "../../middleware/validate";
import { createUserSchema, updateUserSchema } from "./users.schema";
import {
  createUserHandler,
  getUserHandler,
  listUsersHandler,
  updateUserHandler,
} from "./users.controller";

const router = Router();

// Увесь модуль — лише ADMIN (керування користувачами)
router.use(authenticate, requireRole(["ADMIN"]));

router.get("/", listUsersHandler);
router.get("/:id", getUserHandler);
router.post("/", validate(createUserSchema), createUserHandler);
router.patch("/:id", validate(updateUserSchema), updateUserHandler);

export default router;
