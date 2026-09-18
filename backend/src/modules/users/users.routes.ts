import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { requireRole } from "../../middleware/requireRole";
import { listUsersHandler } from "./users.controller";

const router = Router();

router.get("/", authenticate, requireRole(["ADMIN"]), listUsersHandler);

export default router;
