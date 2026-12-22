import { asString, asyncHandler } from "../../lib/http";
import * as menuService from "./menu.service";

export const listMenuHandler = asyncHandler(async (req, res) => {
  res.status(200).json(
    await menuService.listMenuItems({
      search: asString(req.query.search),
      category: asString(req.query.category),
      include_inactive: asString(req.query.include_inactive),
    }),
  );
});

export const getMenuItemHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await menuService.getMenuItemById(req.params.id));
});

export const createMenuItemHandler = asyncHandler(async (req, res) => {
  res.status(201).json(await menuService.createMenuItem(req.body));
});

export const updateMenuItemHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await menuService.updateMenuItem(req.params.id, req.body));
});
