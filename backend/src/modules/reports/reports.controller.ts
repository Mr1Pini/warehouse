import { NextFunction, Request, Response } from "express";
import { AppError } from "../../middleware/errorHandler";
import * as reportsService from "./reports.service";

const PDF_TYPE = "application/pdf";
const EXCEL_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function resolveFormat(value: unknown): "pdf" | "excel" {
  if (value === "pdf" || value === "excel") return value;
  throw new AppError(400, "format має бути pdf або excel");
}

// Ім'я файлу лишаємо ASCII — щоб не залежати від кодування заголовка Content-Disposition
function send(res: Response, file: Buffer, contentType: string, filename: string) {
  res.setHeader("Content-Type", contentType);
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("Content-Length", file.length);
  res.end(file);
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function exportInvoiceHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const format = resolveFormat(req.query.format);
    const transaction = await reportsService.getInvoiceForExport(req.params.id);

    // RBAC-матриця (розділ 5): комірник експортує лише власні накладні
    if (req.user!.role === "STOREKEEPER" && transaction.user_id !== req.user!.userId) {
      throw new AppError(403, "Комірник може експортувати лише власні накладні");
    }

    const shortId = transaction.id.slice(0, 8);

    if (format === "pdf") {
      const file = await reportsService.invoicePdf(transaction.id);
      return send(res, file, PDF_TYPE, `invoice-${shortId}.pdf`);
    }

    const file = await reportsService.invoiceExcel(transaction.id);
    return send(res, file, EXCEL_TYPE, `invoice-${shortId}.xlsx`);
  } catch (err) {
    next(err);
  }
}

export async function exportDeficitHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const format = resolveFormat(req.query.format);

    if (format === "pdf") {
      const file = await reportsService.deficitPdf();
      return send(res, file, PDF_TYPE, `deficit-${today()}.pdf`);
    }

    const file = await reportsService.deficitExcel();
    return send(res, file, EXCEL_TYPE, `deficit-${today()}.xlsx`);
  } catch (err) {
    next(err);
  }
}

export async function exportActiveProductsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const format = resolveFormat(req.query.format);

    if (format === "pdf") {
      const file = await reportsService.activeProductsPdf();
      return send(res, file, PDF_TYPE, `products-${today()}.pdf`);
    }

    const file = await reportsService.activeProductsExcel();
    return send(res, file, EXCEL_TYPE, `products-${today()}.xlsx`);
  } catch (err) {
    next(err);
  }
}

export async function exportPersonnelHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.query.user_id;
    if (typeof userId !== "string" || !userId) {
      throw new AppError(400, "Вкажіть user_id");
    }

    const format = (req.query.format as string) ?? "excel";
    if (format !== "excel") {
      throw new AppError(400, "Звіт по персоналу доступний лише у форматі excel");
    }

    const asString = (value: unknown) => (typeof value === "string" ? value : undefined);
    const file = await reportsService.personnelExcel(userId, {
      from: asString(req.query.from),
      to: asString(req.query.to),
    });

    return send(res, file, EXCEL_TYPE, `personnel-${userId.slice(0, 8)}-${today()}.xlsx`);
  } catch (err) {
    next(err);
  }
}

export async function exportTurnoverHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const format = (req.query.format as string) ?? "excel";
    if (format !== "excel") {
      throw new AppError(400, "Звіт товарообігу доступний лише у форматі excel");
    }

    const asString = (value: unknown) => (typeof value === "string" ? value : undefined);
    const file = await reportsService.turnoverExcel({
      from: asString(req.query.from),
      to: asString(req.query.to),
    });

    return send(res, file, EXCEL_TYPE, `turnover-${today()}.xlsx`);
  } catch (err) {
    next(err);
  }
}
