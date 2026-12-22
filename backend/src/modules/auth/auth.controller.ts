import { asyncHandler } from "../../lib/http";
import * as authService from "./auth.service";

export const loginHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await authService.login(req.body));
});

export const meHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await authService.getCurrentUser(req.user!.userId));
});
