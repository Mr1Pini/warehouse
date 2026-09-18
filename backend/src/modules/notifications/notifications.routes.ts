import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import {
  listNotificationsHandler,
  markAllReadHandler,
  markReadHandler,
} from "./notifications.controller";

const router = Router();

router.use(authenticate);

router.get("/", listNotificationsHandler);
router.patch("/read-all", markAllReadHandler);
router.patch("/:id/read", markReadHandler);

export default router;
