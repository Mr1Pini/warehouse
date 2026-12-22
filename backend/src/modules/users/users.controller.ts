import { asyncHandler } from "../../lib/http";
import * as usersService from "./users.service";

export const listUsersHandler = asyncHandler(async (_req, res) => {
  res.status(200).json(await usersService.listUsers());
});

export const getUserHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await usersService.getUserById(req.params.id));
});

export const createUserHandler = asyncHandler(async (req, res) => {
  res.status(201).json(await usersService.createUser(req.body));
});

export const updateUserHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await usersService.updateUser(req.user!.userId, req.params.id, req.body));
});
