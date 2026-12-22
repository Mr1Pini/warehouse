import { z } from "zod";

const MIN_SECRET_LENGTH = 10;

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL не задано"),
  JWT_SECRET: z.string().min(MIN_SECRET_LENGTH, `JWT_SECRET має містити щонайменше ${MIN_SECRET_LENGTH} символів`),
  JWT_EXPIRES_IN: z.string().default("8h"),
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGIN: z
    .string()
    .optional()
    .transform((value) =>
      (value ?? "")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
});

function parseEnv() {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const problems = result.error.errors.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("\n");
    throw new Error(`Некоректні змінні оточення:\n${problems}`);
  }
  return result.data;
}

export const env = parseEnv();

export function telegramConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  return token && chatId ? { token, chatId } : null;
}
