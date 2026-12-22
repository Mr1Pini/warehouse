import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { validate } from "../../middleware/validate";
import { createIncomingSchema, createWriteOffSchema } from "./transactions.schema";
import {
  createIncomingHandler,
  createWriteOffHandler,
  getTransactionHandler,
  listTransactionsHandler,
} from "./transactions.controller";

const router = Router();

router.use(authenticate);

router.get("/", listTransactionsHandler);
router.post("/incoming", validate(createIncomingSchema), createIncomingHandler);
router.post("/write-off", validate(createWriteOffSchema), createWriteOffHandler);
router.get("/:id", getTransactionHandler);

export default router;
