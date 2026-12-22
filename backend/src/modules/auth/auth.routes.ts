import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { authenticate } from "../../middleware/authenticate";
import { validate } from "../../middleware/validate";
import { loginSchema } from "./auth.schema";
import { loginHandler, meHandler } from "./auth.controller";

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const FAILED_LOGIN_ATTEMPTS = 10;

const loginLimiter = rateLimit({
  windowMs: LOGIN_WINDOW_MS,
  limit: FAILED_LOGIN_ATTEMPTS,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Забагато невдалих спроб входу. Спробуйте за кілька хвилин" },
});

const router = Router();

router.post("/login", loginLimiter, validate(loginSchema), loginHandler);
router.get("/me", authenticate, meHandler);

export default router;
