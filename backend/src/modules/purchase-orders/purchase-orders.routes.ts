import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { MANAGEMENT, requireRole } from "../../middleware/requireRole";
import { validate } from "../../middleware/validate";
import { createOrderSchema, generateOrdersSchema, receiveOrderSchema, updateOrderSchema } from "./purchase-orders.schema";
import {
  cancelOrderHandler,
  createOrderHandler,
  generateOrdersHandler,
  getOrderHandler,
  listOrdersHandler,
  receiveOrderHandler,
  sendOrderHandler,
  suggestionsHandler,
  updateOrderHandler,
} from "./purchase-orders.controller";

const router = Router();
const management = requireRole(MANAGEMENT);

router.use(authenticate);

router.get("/", listOrdersHandler);
router.get("/suggestions", suggestionsHandler);
router.post("/generate", management, validate(generateOrdersSchema), generateOrdersHandler);
router.post("/", management, validate(createOrderSchema), createOrderHandler);
router.get("/:id", getOrderHandler);
router.patch("/:id", management, validate(updateOrderSchema), updateOrderHandler);
router.post("/:id/send", management, sendOrderHandler);
router.post("/:id/cancel", management, cancelOrderHandler);
router.post("/:id/receive", validate(receiveOrderSchema), receiveOrderHandler);

export default router;
