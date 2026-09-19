import { isAxiosError } from "axios";
import { apiClient } from "./client";

/**
 * Завантаження файлу через API: звичайне посилання не підходить, бо ендпоінти
 * експорту вимагають заголовок Authorization. Тому тягнемо blob і віддаємо його
 * браузеру через тимчасове object-URL посилання.
 */
export async function downloadFile(
  url: string,
  params: Record<string, unknown> = {},
  fallbackName = "report",
): Promise<void> {
  try {
    const response = await apiClient.get<Blob>(url, { params, responseType: "blob" });

    const disposition = response.headers["content-disposition"];
    const match = typeof disposition === "string" ? /filename="?([^";]+)"?/.exec(disposition) : null;

    const objectUrl = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = match?.[1] ?? fallbackName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  } catch (err) {
    // Помилку сервер повертає як JSON, але responseType: "blob" віддає її як Blob —
    // розпаковуємо назад, щоб показати користувачу нормальний текст.
    if (isAxiosError(err) && err.response?.data instanceof Blob) {
      try {
        err.response.data = JSON.parse(await err.response.data.text());
      } catch {
        // тіло не JSON — лишаємо як є, спрацює загальний фолбек
      }
    }
    throw err;
  }
}
