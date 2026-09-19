import { useEffect, useState } from "react";
import SalesTrendChart from "../components/SalesTrendChart";
import { extractErrorMessage } from "../api/errors";
import {
  fetchExpensesTrend,
  fetchMargin,
  fetchSalesTrend,
  fetchStaleProducts,
  fetchSuppliersRating,
  fetchTopProducts,
} from "../api/analytics";
import type {
  MarginCategory,
  SalesTrend,
  StaleProduct,
  SupplierRating,
  TopProduct,
} from "../api/types";

function money(value: number): string {
  return value.toLocaleString("uk-UA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function Panel({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white shadow-sm">
      <div className="border-b border-gray-100 px-4 py-3">
        <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

export default function Analytics() {
  const [trend, setTrend] = useState<SalesTrend | null>(null);
  const [expensesTrend, setExpensesTrend] = useState<SalesTrend | null>(null);
  const [groupBy, setGroupBy] = useState<"day" | "week">("day");
  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
  const [stale, setStale] = useState<{ days: number; items: StaleProduct[] } | null>(null);
  const [staleDays, setStaleDays] = useState(30);
  const [categories, setCategories] = useState<MarginCategory[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierRating[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsLoading(true);
    Promise.all([
      fetchSalesTrend({ groupBy }),
      fetchExpensesTrend({ groupBy }),
      fetchTopProducts({ limit: 10 }),
      fetchStaleProducts(staleDays),
      fetchMargin(),
      fetchSuppliersRating(),
    ])
      .then(([trendData, expensesData, top, staleData, margin, suppliersData]) => {
        setTrend(trendData);
        setExpensesTrend(expensesData);
        setTopProducts(top);
        setStale(staleData);
        setCategories(margin.categories);
        setSuppliers(suppliersData);
        setError(null);
      })
      .catch((err) => setError(extractErrorMessage(err, "Не вдалося завантажити аналітику")))
      .finally(() => setIsLoading(false));
  }, [groupBy, staleDays]);

  if (isLoading && !trend) {
    return <p className="text-sm text-gray-400">Завантаження...</p>;
  }

  if (error) {
    return <p className="text-sm text-status-danger">{error}</p>;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Аналітика</h1>

      <Panel
        title="Динаміка продажів"
        subtitle={`Виручка за ${groupBy === "day" ? "днями" : "тижнями"} · разом ${money(trend?.total_revenue ?? 0)} за ${trend?.total_units ?? 0} од.`}
      >
        <div className="px-4 pb-4 pt-2">
          <div className="mb-2 flex justify-end gap-1">
            {(["day", "week"] as const).map((value) => (
              <button
                key={value}
                onClick={() => setGroupBy(value)}
                className={`rounded-md px-3 py-1 text-xs font-medium ${
                  groupBy === value ? "bg-accent text-white" : "text-gray-500 hover:bg-gray-100"
                }`}
              >
                {value === "day" ? "По днях" : "По тижнях"}
              </button>
            ))}
          </div>
          {trend && <SalesTrendChart points={trend.points} groupBy={trend.group_by} />}
        </div>
      </Panel>

      <Panel
        title="Динаміка витрат"
        subtitle={`Закупівля за ${groupBy === "day" ? "днями" : "тижнями"} · разом ${money(expensesTrend?.total_revenue ?? 0)} за ${expensesTrend?.total_units ?? 0} од.`}
      >
        <div className="px-4 pb-4 pt-2">
          {expensesTrend && (
            <SalesTrendChart
              points={expensesTrend.points}
              groupBy={expensesTrend.group_by}
              color="#D97706"
              valueLabel="Витрати"
              ariaLabel="Динаміка витрат"
            />
          )}
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Топ товарів за оборотом">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs font-medium uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Товар</th>
                <th className="px-4 py-3 text-right">Продано</th>
                <th className="px-4 py-3 text-right">Оборот</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {topProducts.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-gray-400">
                    Продажів ще не було
                  </td>
                </tr>
              )}
              {topProducts.map((product) => (
                <tr key={product.id}>
                  <td className="px-4 py-3 text-gray-900">
                    <span className="font-mono text-xs text-gray-500">{product.sku}</span> {product.name}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-600">{product.units_sold}</td>
                  <td className="px-4 py-3 text-right tabular-nums font-medium text-gray-900">
                    {money(product.revenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <Panel title="Рейтинг постачальників" subtitle="Відсоток виконання поставок">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs font-medium uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Постачальник</th>
                <th className="px-4 py-3 text-right">Поставок</th>
                <th className="px-4 py-3 text-right">Рейтинг</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {suppliers.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-gray-400">
                    Постачальників ще немає
                  </td>
                </tr>
              )}
              {suppliers.map((supplier) => (
                <tr key={supplier.id}>
                  <td className="px-4 py-3 text-gray-900">{supplier.name}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-600">{supplier.deliveries}</td>
                  <td className="px-4 py-3 text-right tabular-nums font-medium text-gray-900">
                    {supplier.rating === null ? (
                      <span className="text-gray-400">—</span>
                    ) : (
                      `${supplier.rating.toFixed(1)}%`
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <Panel title="Маржа по категоріях">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs font-medium uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Категорія</th>
                <th className="px-4 py-3 text-right">Позицій</th>
                <th className="px-4 py-3 text-right">Сер. маржа</th>
                <th className="px-4 py-3 text-right">Націнка</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {categories.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-gray-400">
                    Товарів ще немає
                  </td>
                </tr>
              )}
              {categories.map((category) => (
                <tr key={category.category}>
                  <td className="px-4 py-3 text-gray-900">{category.category}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-600">{category.products}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-600">
                    {money(category.avg_margin)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-medium text-gray-900">
                    {category.avg_margin_percent.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <Panel title="Неліквід" subtitle={`Товари без продажів понад ${stale?.days ?? staleDays} днів`}>
          <div className="flex justify-end gap-1 px-4 pt-3">
            {[7, 30, 90].map((days) => (
              <button
                key={days}
                onClick={() => setStaleDays(days)}
                className={`rounded-md px-3 py-1 text-xs font-medium ${
                  staleDays === days ? "bg-accent text-white" : "text-gray-500 hover:bg-gray-100"
                }`}
              >
                {days} дн.
              </button>
            ))}
          </div>
          <table className="mt-2 w-full text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs font-medium uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Товар</th>
                <th className="px-4 py-3 text-right">Залишок</th>
                <th className="px-4 py-3 text-right">Заморожено</th>
                <th className="px-4 py-3 text-right">Без продажу</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {(!stale || stale.items.length === 0) && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-gray-400">
                    Увесь асортимент рухається
                  </td>
                </tr>
              )}
              {stale?.items.map((product) => (
                <tr key={product.id}>
                  <td className="px-4 py-3 text-gray-900">
                    <span className="font-mono text-xs text-gray-500">{product.sku}</span> {product.name}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-600">{product.quantity}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-600">
                    {money(product.stock_value)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-600">
                    {product.days_without_sale === null ? "жодного" : `${product.days_without_sale} дн.`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>
    </div>
  );
}
