import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { validate } from "../../middleware/validate";
import { createSessionSchema } from "./inventory.schema";
import { createSessionHandler, getSessionHandler, listSessionsHandler } from "./inventory.controller";

const router = Router();

router.use(authenticate);

router.get("/sessions", listSessionsHandler);
router.post("/sessions", validate(createSessionSchema), createSessionHandler);
router.get("/sessions/:id", getSessionHandler);

export default router;
