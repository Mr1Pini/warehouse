import { createBrowserRouter } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import RoleGuard from "./components/RoleGuard";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import Suppliers from "./pages/Suppliers";
import Transactions from "./pages/Transactions";
import TransactionTypeList from "./pages/TransactionTypeList";
import TransactionDetail from "./pages/TransactionDetail";
import Inventory from "./pages/Inventory";
import Analytics from "./pages/Analytics";
import Notifications from "./pages/Notifications";
import Users from "./pages/Users";
import Reports from "./pages/Reports";

export const router = createBrowserRouter([
  { path: "/login", element: <Login /> },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <Layout />,
        children: [
          { path: "/", element: <Dashboard /> },
          { path: "/products", element: <Products /> },
          { path: "/suppliers", element: <Suppliers /> },
          { path: "/transactions", element: <Transactions /> },
          { path: "/transactions/incoming", element: <TransactionTypeList type="INCOMING" /> },
          { path: "/transactions/outgoing", element: <TransactionTypeList type="OUTGOING" /> },
          { path: "/transactions/write-off", element: <TransactionTypeList type="WRITE_OFF" /> },
          { path: "/transactions/:id", element: <TransactionDetail /> },
          { path: "/inventory", element: <Inventory /> },
          {
            path: "/analytics",
            element: (
              <RoleGuard allowed={["ADMIN", "MANAGER"]}>
                <Analytics />
              </RoleGuard>
            ),
          },
          { path: "/notifications", element: <Notifications /> },
          {
            path: "/reports",
            element: (
              <RoleGuard allowed={["ADMIN", "MANAGER"]}>
                <Reports />
              </RoleGuard>
            ),
          },
          {
            path: "/users",
            element: (
              <RoleGuard allowed={["ADMIN"]}>
                <Users />
              </RoleGuard>
            ),
          },
        ],
      },
    ],
  },
]);
