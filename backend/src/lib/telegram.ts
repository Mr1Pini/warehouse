import { telegramConfig } from "../config/env";

const TELEGRAM_API = "https://api.telegram.org";
const REQUEST_TIMEOUT_MS = 5000;

export async function sendTelegramMessage(text: string): Promise<boolean> {
  const config = telegramConfig();
  if (!config) {
    return false;
  }

  try {
    const response = await fetch(`${TELEGRAM_API}/bot${config.token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: config.chatId, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.error(`Telegram: не вдалося надіслати повідомлення (HTTP ${response.status})`);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Telegram: помилка надсилання повідомлення", err);
    return false;
  }
}
