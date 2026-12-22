import { asString, asyncHandler } from "../../lib/http";
import * as inventoryService from "./inventory.service";

export const createSessionHandler = asyncHandler(async (req, res) => {
  res.status(201).json(await inventoryService.createSession(req.user!.userId, req.body));
});

export const listSessionsHandler = asyncHandler(async (req, res) => {
  res.status(200).json(
    await inventoryService.listSessions({
      from: asString(req.query.from),
      to: asString(req.query.to),
      page: asString(req.query.page),
    }),
  );
});

export const getSessionHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await inventoryService.getSessionById(req.params.id));
});
