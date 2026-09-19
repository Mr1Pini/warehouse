import path from "path";
import dotenv from "dotenv";

// Тести працюють на окремій базі warehouse_test — щоб не чіпати робочі дані.
// Завантажується до того, як створиться PrismaClient.
dotenv.config({ path: path.resolve(__dirname, "../../.env.test") });

if (!process.env.DATABASE_URL?.includes("warehouse_test")) {
  throw new Error(
    "Тести очікують DATABASE_URL на базі warehouse_test. Перевірте backend/.env.test",
  );
}
