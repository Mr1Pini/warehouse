import { useMutation } from "@tanstack/react-query";
import { downloadFile } from "../../shared/api/download";
import type { ExportFormat } from "../../shared/api/download";
import type { PeriodParams } from "../../shared/lib/period";

export type DocumentKind = "transaction" | "inventory" | "order";
export type ReportKind = "deficit" | "stock" | "sales" | "personnel";

export const LABELS_DOWNLOAD_ERROR = "Не вдалося сформувати етикетки";

const documentPaths: Record<DocumentKind, (id: string | number) => string> = {
  transaction: (id) => `/transactions/${id}/export`,
  inventory: (id) => `/inventory/sessions/${id}/export`,
  order: (id) => `/purchase-orders/${id}/export`,
};

const extensions: Record<ExportFormat, string> = { pdf: "pdf", excel: "xlsx" };

export function downloadDocument(kind: DocumentKind, id: string | number, format: ExportFormat) {
  return downloadFile(documentPaths[kind](id), { format }, `${kind}-${id}.${extensions[format]}`);
}

export interface ReportParams extends PeriodParams {
  user_id?: string;
}

export function downloadReport(kind: ReportKind, format: ExportFormat, params: ReportParams = {}) {
  return downloadFile(`/reports/${kind}/export`, { ...params, format }, `${kind}.${extensions[format]}`);
}

export interface LabelsRequest {
  productIds?: string[];
  copies?: number;
}

export function downloadLabels({ productIds, copies }: LabelsRequest = {}) {
  const params = { product_ids: productIds?.join(","), copies };
  return downloadFile("/reports/labels/export", params, "labels.pdf");
}

export function useLabelsDownload() {
  return useMutation({ mutationFn: downloadLabels });
}
