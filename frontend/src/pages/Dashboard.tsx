import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchProducts } from "../api/products";
import { fetchSalesTrend, fetchSuppliersRating } from "../api/analytics";
import { useAuth } from "../context/AuthContext";
import type { Product } from "../api/types";

interface KpiCardProps {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "danger";
  to?: string;
}

function KpiCard({ label, value, hint, tone = "default", to }: KpiCardProps) {
  const card = (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <p className="text-xs font-medium uppercase text-gray-500">{label}</p>
      <p
        className={`mt-2 text-2xl font-semibold ${
          tone === "danger" ? "text-status-danger" : "text-gray-900"
        }`}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );

  return to ? (
    <Link to={to} className="block transition-shadow hover:shadow-sm">
      {card}
    </Link>
  ) : (
    card
  );
}

function monthStart(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
}

export default function Dashboard() {
  const { user } = useAuth();
  const canSeeAnalytics = user?.role === "ADMIN" || user?.role === "MANAGER";

  const [products, setProducts] = useState<Product[]>([]);
  const [turnover, setTurnover] = useState<number | null>(null);
  const [bestSupplier, setBestSupplier] = useState<{ name: string; rating: number | null } | null>(null);

  useEffect(() => {
    fetchProducts().then(setProducts).catch(() => {});
  }, []);

  useEffect(() => {
    if (!canSeeAnalytics) return;
    fetchSalesTrend({ from: monthStart(), groupBy: "day" })
      .then((trend) => setTurnover(trend.total_revenue))
      .catch(() => {});
    fetchSuppliersRating()
      .then((suppliers) => setBestSupplier(suppliers[0] ?? null))
      .catch(() => {});
  }, [canSeeAnalytics]);

  const activeProducts = products.filter((product) => product.is_active);
  const totalUnits = activeProducts.reduce((sum, product) => sum + product.quantity, 0);
  const deficitProducts = activeProducts.filter((product) => product.quantity <= product.min_threshold);

  return (
    <div>
      <h1 className="mb-4 text-xl font-semibold text-gray-900">Дашборд</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Товарів на складі"
          value={String(activeProducts.length)}
          hint={`${totalUnits.toLocaleString("uk-UA")} одиниць загалом`}
          to="/products"
        />

        <KpiCard
          label="Товари з дефіцитом"
          value={String(deficitProducts.length)}
          hint={deficitProducts.length > 0 ? "Залишок на рівні порогу або нижче" : "Усі позиції в нормі"}
          tone={deficitProducts.length > 0 ? "danger" : "default"}
          to="/products"
        />

        {canSeeAnalytics && (
          <>
            <KpiCard
              label="Товарообіг за місяць"
              value={
                turnover === null
                  ? "—"
                  : turnover.toLocaleString("uk-UA", { maximumFractionDigits: 0 })
              }
              hint="Виручка з продажів від початку місяця"
              to="/analytics"
            />

            <KpiCard
              label="Найкращий постачальник"
              value={bestSupplier?.name ?? "—"}
              hint={
                bestSupplier?.rating != null
                  ? `Виконання поставок ${bestSupplier.rating.toFixed(1)}%`
                  : "Поставок ще не було"
              }
              to="/analytics"
            />
          </>
        )}
      </div>

      {deficitProducts.length > 0 && (
        <div className="mt-6 overflow-hidden rounded-lg border border-gray-200 bg-white">
          <div className="border-b border-gray-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-gray-900">Позиції, що потребують поповнення</h2>
          </div>
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs font-medium uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Товар</th>
                <th className="px-4 py-3">Категорія</th>
                <th className="px-4 py-3 text-right">Залишок</th>
                <th className="px-4 py-3 text-right">Поріг</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {deficitProducts.map((product) => (
                <tr key={product.id}>
                  <td className="px-4 py-3 text-gray-900">
                    <span className="font-mono text-xs text-gray-500">{product.sku}</span> {product.name}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{product.category}</td>
                  <td className="px-4 py-3 text-right tabular-nums font-medium text-status-danger">
                    {product.quantity}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-500">{product.min_threshold}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
