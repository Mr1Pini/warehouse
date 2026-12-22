import path from "path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(__dirname, "../../.env.test") });

delete process.env.TELEGRAM_BOT_TOKEN;
delete process.env.TELEGRAM_CHAT_ID;

const TEST_DATABASE_PATTERN = /\/[\w-]+_test(\?|$)/;

if (!TEST_DATABASE_PATTERN.test(process.env.DATABASE_URL ?? "")) {
  throw new Error("Тести очікують окрему базу з назвою *_test. Перевірте backend/.env.test");
}
