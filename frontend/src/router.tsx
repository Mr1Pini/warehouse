import { createBrowserRouter } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import Suppliers from "./pages/Suppliers";
import Transactions from "./pages/Transactions";
import Inventory from "./pages/Inventory";
import Analytics from "./pages/Analytics";
import Notifications from "./pages/Notifications";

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
          { path: "/inventory", element: <Inventory /> },
          { path: "/analytics", element: <Analytics /> },
          { path: "/notifications", element: <Notifications /> },
        ],
      },
    ],
  },
]);
