import { NextFunction, Request, Response } from "express";
import * as usersService from "./users.service";

export async function listUsersHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const users = await usersService.listUsers();
    res.status(200).json(users);
  } catch (err) {
    next(err);
  }
}
