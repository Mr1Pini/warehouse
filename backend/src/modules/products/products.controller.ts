import { asString, asyncHandler } from "../../lib/http";
import * as productsService from "./products.service";

export const listProductsHandler = asyncHandler(async (req, res) => {
  res.status(200).json(
    await productsService.listProducts({
      search: asString(req.query.search),
      category: asString(req.query.category),
      status: asString(req.query.status),
      include_inactive: asString(req.query.include_inactive),
    }),
  );
});

export const listCategoriesHandler = asyncHandler(async (_req, res) => {
  res.status(200).json(await productsService.listCategories());
});

export const getProductHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await productsService.getProductById(req.params.id));
});

export const getProductByBarcodeHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await productsService.getProductByBarcode(req.params.barcode));
});

export const createProductHandler = asyncHandler(async (req, res) => {
  res.status(201).json(await productsService.createProduct(req.body));
});

export const updateProductHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await productsService.updateProduct(req.params.id, req.body));
});

export const assignBarcodeHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await productsService.assignInternalBarcode(req.params.id));
});

export const listExpiringHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await productsService.listExpiringBatches({ days: asString(req.query.days) }));
});

export const getMovementHandler = asyncHandler(async (req, res) => {
  res.status(200).json(await productsService.getProductMovement(req.params.id, { days: asString(req.query.days) }));
});
