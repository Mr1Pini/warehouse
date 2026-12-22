import { isAxiosError } from "axios";
import { http } from "./http";

export type ExportFormat = "pdf" | "excel";

const FILENAME_PATTERN = /filename="?([^";]+)"?/;

async function unwrapBlobError(error: unknown) {
  if (isAxiosError(error) && error.response?.data instanceof Blob) {
    const text = await error.response.data.text();
    try {
      error.response.data = JSON.parse(text);
    } catch {
      error.response.data = { error: text };
    }
  }
  return error;
}

export async function downloadFile(url: string, params: Record<string, unknown>, fallbackName: string) {
  try {
    const response = await http.get<Blob>(url, { params, responseType: "blob" });
    const disposition = response.headers["content-disposition"];
    const filename = typeof disposition === "string" ? FILENAME_PATTERN.exec(disposition)?.[1] : undefined;

    const objectUrl = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename ?? fallbackName;
    link.click();
    URL.revokeObjectURL(objectUrl);
  } catch (error) {
    throw await unwrapBlobError(error);
  }
}
