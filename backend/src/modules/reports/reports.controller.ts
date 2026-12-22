import { Request } from "express";
import { today } from "../../lib/dates";
import { EXPORT_FORMATS, ExportFormat, asString, asyncHandler, parseChoice, sendFile } from "../../lib/http";
import { AppError } from "../../middleware/errorHandler";
import { parseOrderId } from "../purchase-orders";
import { renderDocument, renderLabels } from "./report-renderer";
import * as reportsService from "./reports.service";

const DEFAULT_FORMAT: ExportFormat = "pdf";
const USER_ID_PREFIX_LENGTH = 8;

function resolveFormat(req: Request): ExportFormat {
  return parseChoice(EXPORT_FORMATS, asString(req.query.format), "format має бути pdf або excel") ?? DEFAULT_FORMAT;
}

function period(req: Request) {
  return { from: asString(req.query.from), to: asString(req.query.to) };
}

export const exportTransactionHandler = asyncHandler(async (req, res) => {
  const format = resolveFormat(req);
  const document = await reportsService.transactionDocument(req.params.id, req.user!);
  sendFile(res, await renderDocument(document, format), format, `document-${reportsService.documentNumber(req.params.id)}`);
});

export const exportInventoryHandler = asyncHandler(async (req, res) => {
  const format = resolveFormat(req);
  const document = await reportsService.inventoryDocument(req.params.id);
  sendFile(res, await renderDocument(document, format), format, `inventory-${reportsService.documentNumber(req.params.id)}`);
});

export const exportOrderHandler = asyncHandler(async (req, res) => {
  const format = resolveFormat(req);
  const id = parseOrderId(req.params.id);
  const document = await reportsService.orderDocument(id);
  sendFile(res, await renderDocument(document, format), format, `order-${id}`);
});

export const exportDeficitHandler = asyncHandler(async (req, res) => {
  const format = resolveFormat(req);
  sendFile(res, await renderDocument(await reportsService.deficitDocument(), format), format, `deficit-${today()}`);
});

export const exportStockHandler = asyncHandler(async (req, res) => {
  const format = resolveFormat(req);
  sendFile(res, await renderDocument(await reportsService.stockDocument(), format), format, `stock-${today()}`);
});

export const exportSalesHandler = asyncHandler(async (req, res) => {
  const format = resolveFormat(req);
  const document = await reportsService.salesDocument(period(req));
  sendFile(res, await renderDocument(document, format), format, `sales-${today()}`);
});

export const exportPersonnelHandler = asyncHandler(async (req, res) => {
  const format = resolveFormat(req);
  const userId = asString(req.query.user_id);
  if (!userId) {
    throw new AppError(400, "Оберіть працівника");
  }
  const document = await reportsService.personnelDocument(userId, period(req));
  sendFile(res, await renderDocument(document, format), format, `personnel-${userId.slice(0, USER_ID_PREFIX_LENGTH)}-${today()}`);
});

export const exportLabelsHandler = asyncHandler(async (req, res) => {
  const labels = await reportsService.labelsData({
    product_ids: asString(req.query.product_ids),
    copies: asString(req.query.copies),
  });
  sendFile(res, await renderLabels(labels), "pdf", `labels-${today()}`);
});
