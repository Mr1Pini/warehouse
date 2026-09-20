import express from "express";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import { openApiSpec } from "./docs/openapi";
import authRoutes from "./modules/auth/auth.routes";
import usersRoutes from "./modules/users/users.routes";
import suppliersRoutes from "./modules/suppliers/suppliers.routes";
import productsRoutes from "./modules/products/products.routes";
import transactionsRoutes from "./modules/transactions/transactions.routes";
import inventoryRoutes from "./modules/inventory/inventory.routes";
import notificationsRoutes from "./modules/notifications/notifications.routes";
import analyticsRoutes from "./modules/analytics/analytics.routes";
import reportsRoutes from "./modules/reports/reports.routes";
import { errorHandler } from "./middleware/errorHandler";

const app = express();

// Без CORS_ORIGIN (локальна розробка) — дозволити все, як і раніше.
// З CORS_ORIGIN (прод) — лише перелічені домени фронтенду (через кому).
const allowedOrigins = process.env.CORS_ORIGIN?.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors(allowedOrigins && allowedOrigins.length > 0 ? { origin: allowedOrigins } : undefined));
app.use(express.json());

app.get("/health", (_req, res) => res.status(200).json({ status: "ok" }));

// Документація REST API (Swagger UI) + сира OpenAPI-специфікація
app.get("/api-docs.json", (_req, res) => res.status(200).json(openApiSpec));
app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(openApiSpec, {
    customSiteTitle: "Warehouse API — документація",
    swaggerOptions: { persistAuthorization: true, displayRequestDuration: true, tagsSorter: "alpha" },
  }),
);

app.use("/auth", authRoutes);
app.use("/users", usersRoutes);
app.use("/suppliers", suppliersRoutes);
app.use("/products", productsRoutes);
app.use("/transactions", transactionsRoutes);
app.use("/inventory", inventoryRoutes);
app.use("/notifications", notificationsRoutes);
app.use("/analytics", analyticsRoutes);
app.use("/reports", reportsRoutes);

app.use(errorHandler);

export default app;
