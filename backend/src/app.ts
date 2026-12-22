import express from "express";
import compression from "compression";
import cors from "cors";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env";
import { openApiSpec } from "./docs/openapi";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { analyticsRouter } from "./modules/analytics";
import { authRouter } from "./modules/auth";
import { inventoryRouter } from "./modules/inventory";
import { menuRouter } from "./modules/menu";
import { notificationsRouter } from "./modules/notifications";
import { productsRouter } from "./modules/products";
import { purchaseOrdersRouter } from "./modules/purchase-orders";
import { reportsRouter } from "./modules/reports";
import { salesRouter } from "./modules/sales";
import { suppliersRouter } from "./modules/suppliers";
import { transactionsRouter } from "./modules/transactions";
import { usersRouter } from "./modules/users";

const JSON_BODY_LIMIT = "1mb";
const EXPOSED_HEADERS = ["Content-Disposition"];

const app = express();

app.set("trust proxy", 1);
app.use(helmet());
app.use(compression());
app.use(cors({ ...(env.CORS_ORIGIN.length > 0 ? { origin: env.CORS_ORIGIN } : {}), exposedHeaders: EXPOSED_HEADERS }));
app.use(express.json({ limit: JSON_BODY_LIMIT }));

app.get("/health", (_req, res) => res.status(200).json({ status: "ok" }));
app.get("/api-docs.json", (_req, res) => res.status(200).json(openApiSpec));
app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(openApiSpec, {
    customSiteTitle: "Tiger Tea Inventory API",
    swaggerOptions: { persistAuthorization: true, displayRequestDuration: true, tagsSorter: "alpha" },
  }),
);

app.use(reportsRouter);
app.use("/auth", authRouter);
app.use("/users", usersRouter);
app.use("/suppliers", suppliersRouter);
app.use("/products", productsRouter);
app.use("/menu", menuRouter);
app.use("/sales", salesRouter);
app.use("/transactions", transactionsRouter);
app.use("/inventory", inventoryRouter);
app.use("/purchase-orders", purchaseOrdersRouter);
app.use("/notifications", notificationsRouter);
app.use("/analytics", analyticsRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
