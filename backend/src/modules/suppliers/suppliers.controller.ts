import { asString, asyncHandler } from "../../lib/http";
import * as suppliersService from "./suppliers.service";

export const listSuppliersHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await suppliersService.listSuppliers(asString(req.query.search)));
});

export const getSupplierHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await suppliersService.getSupplierById(req.params.id));
});

export const createSupplierHandler = asyncHandler(async (req, res) => {
  res.status(201).json(await suppliersService.createSupplier(req.body));
});

export const updateSupplierHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await suppliersService.updateSupplier(req.params.id, req.body));
});

export const deleteSupplierHandler = asyncHandler(async (req, res) => {
  await suppliersService.deleteSupplier(req.params.id);
  res.status(204).end();
});
