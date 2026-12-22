import { NextFunction, Request, RequestHandler, Response } from "express";
import { AppError } from "../middleware/errorHandler";

export function asyncHandler(handler: (req: Request, res: Response) => Promise<unknown>): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}

export function asString(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

export function parseChoice<T extends string>(choices: readonly T[], value: string | undefined, message: string): T | undefined {
  if (value === undefined) {
    return undefined;
  }
  const choice = choices.find((candidate) => candidate === value);
  if (!choice) {
    throw new AppError(400, message);
  }
  return choice;
}

export const EXPORT_FORMATS = ["pdf", "excel"] as const;

export type ExportFormat = (typeof EXPORT_FORMATS)[number];

const exportFiles: Record<ExportFormat, { extension: string; contentType: string }> = {
  pdf: { extension: "pdf", contentType: "application/pdf" },
  excel: { extension: "xlsx", contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
};

export function sendFile(res: Response, file: Buffer, format: ExportFormat, basename: string) {
  const { extension, contentType } = exportFiles[format];
  res.setHeader("Content-Type", contentType);
  res.setHeader("Content-Disposition", `attachment; filename="${basename}.${extension}"`);
  res.setHeader("Content-Length", file.length);
  res.end(file);
}
