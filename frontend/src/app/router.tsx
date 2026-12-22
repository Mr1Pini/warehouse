import { createBrowserRouter } from "react-router-dom";
import { MANAGEMENT_ROLES } from "../shared/domain";
import { LoginPage, RequireAuth, RequireRole } from "../features/auth";
import { AppLayout, NotFoundPage } from "../features/layout";
import { loadNotificationsPage } from "../features/notifications";
import { lazyPage } from "./lazyPage";

const dashboard = () => import("../features/dashboard");
const sales = () => import("../features/sales");
const stock = () => import("../features/stock");
const journal = () => import("../features/journal");
const inventory = () => import("../features/inventory");
const products = () => import("../features/products");
const menu = () => import("../features/menu");
const orders = () => import("../features/purchase-orders");
const suppliers = () => import("../features/suppliers");
const analytics = () => import("../features/analytics");
const reports = () => import("../features/reports");
const users = () => import("../features/users");

const featureModules = [dashboard, sales, stock, journal, inventory, products, menu, orders, suppliers, analytics, loadNotificationsPage, reports, users];

const prefetchFeatureModules = () => {
  for (const load of featureModules) {
    void load();
  }
};

const DashboardPage = lazyPage(dashboard, (module) => module.DashboardPage);
const SalesPage = lazyPage(sales, (module) => module.SalesPage);
const NewSalePage = lazyPage(sales, (module) => module.NewSalePage);
const SaleDetailPage = lazyPage(sales, (module) => module.SaleDetailPage);
const IncomingPage = lazyPage(stock, (module) => module.IncomingPage);
const WriteOffPage = lazyPage(stock, (module) => module.WriteOffPage);
const JournalPage = lazyPage(journal, (module) => module.JournalPage);
const TransactionDetailPage = lazyPage(journal, (module) => module.TransactionDetailPage);
const InventoryPage = lazyPage(inventory, (module) => module.InventoryPage);
const InventoryCountPage = lazyPage(inventory, (module) => module.InventoryCountPage);
const InventoryDetailPage = lazyPage(inventory, (module) => module.InventoryDetailPage);
const ProductsPage = lazyPage(products, (module) => module.ProductsPage);
const ProductFormPage = lazyPage(products, (module) => module.ProductFormPage);
const ProductDetailPage = lazyPage(products, (module) => module.ProductDetailPage);
const MenuPage = lazyPage(menu, (module) => module.MenuPage);
const MenuItemFormPage = lazyPage(menu, (module) => module.MenuItemFormPage);
const OrdersPage = lazyPage(orders, (module) => module.OrdersPage);
const OrderDetailPage = lazyPage(orders, (module) => module.OrderDetailPage);
const SuppliersPage = lazyPage(suppliers, (module) => module.SuppliersPage);
const SupplierDetailPage = lazyPage(suppliers, (module) => module.SupplierDetailPage);
const SupplierFormPage = lazyPage(suppliers, (module) => module.SupplierFormPage);
const AnalyticsPage = lazyPage(analytics, (module) => module.AnalyticsPage);
const NotificationsPage = lazyPage(loadNotificationsPage, (module) => module.NotificationsPage);
const ReportsPage = lazyPage(reports, (module) => module.ReportsPage);
const UsersPage = lazyPage(users, (module) => module.UsersPage);
const UserFormPage = lazyPage(users, (module) => module.UserFormPage);

export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout onIdle={prefetchFeatureModules} />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: "sales", element: <SalesPage /> },
          { path: "sales/new", element: <NewSalePage /> },
          { path: "sales/:id", element: <SaleDetailPage /> },
          { path: "incoming", element: <IncomingPage /> },
          { path: "write-off", element: <WriteOffPage /> },
          { path: "transactions", element: <JournalPage /> },
          { path: "transactions/:id", element: <TransactionDetailPage /> },
          { path: "inventory", element: <InventoryPage /> },
          { path: "inventory/new", element: <InventoryCountPage /> },
          { path: "inventory/:id", element: <InventoryDetailPage /> },
          { path: "products", element: <ProductsPage /> },
          { path: "products/:id", element: <ProductDetailPage /> },
          { path: "menu", element: <MenuPage /> },
          { path: "orders", element: <OrdersPage /> },
          { path: "orders/:id", element: <OrderDetailPage /> },
          { path: "suppliers", element: <SuppliersPage /> },
          { path: "suppliers/:id", element: <SupplierDetailPage /> },
          { path: "notifications", element: <NotificationsPage /> },
          {
            element: <RequireRole roles={MANAGEMENT_ROLES} />,
            children: [
              { path: "products/new", element: <ProductFormPage /> },
              { path: "products/:id/edit", element: <ProductFormPage /> },
              { path: "menu/new", element: <MenuItemFormPage /> },
              { path: "menu/:id/edit", element: <MenuItemFormPage /> },
              { path: "suppliers/new", element: <SupplierFormPage /> },
              { path: "suppliers/:id/edit", element: <SupplierFormPage /> },
              { path: "analytics", element: <AnalyticsPage /> },
              { path: "reports", element: <ReportsPage /> },
            ],
          },
          {
            element: <RequireRole roles={["ADMIN"]} />,
            children: [
              { path: "users", element: <UsersPage /> },
              { path: "users/new", element: <UserFormPage /> },
              { path: "users/:id/edit", element: <UserFormPage /> },
            ],
          },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
