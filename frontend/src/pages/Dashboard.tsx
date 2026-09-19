import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchProducts } from "../api/products";
import { fetchFinancialSummary } from "../api/analytics";
import { useAuth } from "../context/AuthContext";
import type { FinancialSummary, Product } from "../api/types";

type Tone = "default" | "danger" | "ok";

const toneStyles: Record<Tone, { icon: string; value: string }> = {
  default: { icon: "bg-indigo-50 text-accent", value: "text-gray-900" },
  danger: { icon: "bg-red-50 text-status-danger", value: "text-status-danger" },
  ok: { icon: "bg-green-50 text-status-ok", value: "text-gray-900" },
};

function BoxIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.27 6.96 8.73 5.05 8.73-5.05" />
      <path d="M12 22.08V12" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

function ExpenseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 19V5M5 12l7 7 7-7" />
    </svg>
  );
}

function RevenueIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 5v14M5 12l7-7 7 7" />
    </svg>
  );
}

function MarginIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5h.01M14.5 14.5h.01M15 9l-6 6" />
    </svg>
  );
}

interface KpiCardProps {
  label: string;
  value: string;
  hint?: string;
  tone?: Tone;
  icon: React.ReactNode;
  to?: string;
}

function KpiCard({ label, value, hint, tone = "default", icon, to }: KpiCardProps) {
  const styles = toneStyles[tone];

  const card = (
    <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
        <span className={`flex h-8 w-8 items-center justify-center rounded-md ${styles.icon}`}>{icon}</span>
      </div>
      <p className={`mt-3 text-2xl font-semibold ${styles.value}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );

  return to ? (
    <Link to={to} className="block">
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

function money(value: number): string {
  return value.toLocaleString("uk-UA", { maximumFractionDigits: 0 });
}

export default function Dashboard() {
  const { user } = useAuth();
  const canSeeAnalytics = user?.role === "ADMIN" || user?.role === "MANAGER";

  const [products, setProducts] = useState<Product[]>([]);
  const [financials, setFinancials] = useState<FinancialSummary | null>(null);

  useEffect(() => {
    fetchProducts().then(setProducts).catch(() => {});
  }, []);

  useEffect(() => {
    if (!canSeeAnalytics) return;
    fetchFinancialSummary({ from: monthStart() })
      .then(setFinancials)
      .catch(() => {});
  }, [canSeeAnalytics]);

  const activeProducts = products.filter((product) => product.is_active);
  const totalUnits = activeProducts.reduce((sum, product) => sum + product.quantity, 0);
  const deficitProducts = activeProducts.filter((product) => product.quantity <= product.min_threshold);

  return (
    <div>
      <h1 className="mb-4 text-xl font-semibold text-gray-900">Дашборд</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard
          label="Товарів на складі"
          value={String(activeProducts.length)}
          hint={`${totalUnits.toLocaleString("uk-UA")} одиниць загалом`}
          icon={<BoxIcon />}
          to="/products"
        />

        <KpiCard
          label="Товари з дефіцитом"
          value={String(deficitProducts.length)}
          hint={deficitProducts.length > 0 ? "Залишок на рівні порогу або нижче" : "Усі позиції в нормі"}
          tone={deficitProducts.length > 0 ? "danger" : "default"}
          icon={<AlertIcon />}
          to="/products"
        />

        {canSeeAnalytics && (
          <>
            <KpiCard
              label="Витрати"
              value={financials ? money(financials.expenses) : "—"}
              hint="Закупівля товару від початку місяця"
              icon={<ExpenseIcon />}
              to="/reports"
            />

            <KpiCard
              label="Прибуток"
              value={financials ? money(financials.revenue) : "—"}
              hint="Виручка з продажів від початку місяця"
              tone="ok"
              icon={<RevenueIcon />}
              to="/analytics"
            />

            <KpiCard
              label="Виручка"
              value={financials ? money(financials.margin) : "—"}
              hint="Продаж мінус закупівельна ціна, з початку місяця"
              tone={financials && financials.margin < 0 ? "danger" : "ok"}
              icon={<MarginIcon />}
              to="/analytics"
            />
          </>
        )}
      </div>

      {deficitProducts.length > 0 && (
        <div className="mt-6 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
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
