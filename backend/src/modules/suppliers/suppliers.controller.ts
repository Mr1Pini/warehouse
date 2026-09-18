import { NextFunction, Request, Response } from "express";
import * as suppliersService from "./suppliers.service";

export async function listSuppliersHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const suppliers = await suppliersService.listSuppliers(search);
    res.status(200).json(suppliers);
  } catch (err) {
    next(err);
  }
}

export async function getSupplierHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const supplier = await suppliersService.getSupplierById(req.params.id);
    res.status(200).json(supplier);
  } catch (err) {
    next(err);
  }
}

export async function createSupplierHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const supplier = await suppliersService.createSupplier(req.body);
    res.status(201).json(supplier);
  } catch (err) {
    next(err);
  }
}

export async function updateSupplierHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const supplier = await suppliersService.updateSupplier(req.params.id, req.body);
    res.status(200).json(supplier);
  } catch (err) {
    next(err);
  }
}

export async function deleteSupplierHandler(req: Request, res: Response, next: NextFunction) {
  try {
    await suppliersService.deleteSupplier(req.params.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
