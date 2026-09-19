import express from "express";
import cors from "cors";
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

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => res.status(200).json({ status: "ok" }));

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
