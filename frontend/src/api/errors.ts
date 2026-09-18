import { isAxiosError } from "axios";

export function extractErrorMessage(err: unknown, fallback = "Сталася помилка"): string {
  if (isAxiosError(err)) {
    const message = (err.response?.data as { error?: string } | undefined)?.error;
    if (message) return message;
  }
  return fallback;
}
