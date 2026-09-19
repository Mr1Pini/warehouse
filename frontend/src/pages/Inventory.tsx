import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../api/errors";
import { createCheck, fetchChecks, fetchExpectedQuantity } from "../api/inventory";
import { fetchProducts } from "../api/products";
import type { InventoryCheck, Product } from "../api/types";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("uk-UA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function DifferenceCell({ difference }: { difference: number }) {
  if (difference === 0) {
    return <span className="tabular-nums text-gray-400">0</span>;
  }
  return (
    <span
      className={`tabular-nums font-medium ${difference < 0 ? "text-status-danger" : "text-status-ok"}`}
    >
      {difference > 0 ? `+${difference}` : difference}
    </span>
  );
}

export default function Inventory() {
  const [products, setProducts] = useState<Product[]>([]);
  const [productId, setProductId] = useState("");
  const [expectedQty, setExpectedQty] = useState<number | null>(null);
  const [actualQty, setActualQty] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [checks, setChecks] = useState<InventoryCheck[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [productFilter, setProductFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadChecks() {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchChecks({
        page,
        product_id: productFilter || undefined,
        from: from || undefined,
        to: to || undefined,
      });
      setChecks(data.items);
      setTotal(data.total);
      setTotalPages(data.total_pages);
    } catch (err) {
      setError(extractErrorMessage(err, "Не вдалося завантажити історію переобліків"));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadChecks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, productFilter, from, to]);

  async function loadProducts() {
    const list = await fetchProducts();
    setProducts(list.filter((product) => product.is_active));
  }

  useEffect(() => {
    loadProducts().catch(() => {});
  }, []);

  // Очікуваний залишок беремо з сервера на момент початку перевірки, а не зі
  // списку товарів — щоб комірник бачив актуальне значення (розділ 4.1).
  async function handleProductChange(id: string) {
    setProductId(id);
    setExpectedQty(null);
    setActualQty("");
    setFormError(null);
    setSuccessMessage(null);
    if (!id) return;
    try {
      const data = await fetchExpectedQuantity(id);
      setExpectedQty(data.expected_qty);
    } catch (err) {
      setFormError(extractErrorMessage(err, "Не вдалося отримати поточний залишок"));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSuccessMessage(null);
    setIsSubmitting(true);
    try {
      const check = await createCheck({ product_id: productId, actual_qty: Number(actualQty) });
      setSuccessMessage(
        check.difference === 0
          ? "Розбіжностей немає — залишок підтверджено"
          : `Зафіксовано розбіжність ${check.difference > 0 ? "+" : ""}${check.difference}, створено коригування`,
      );
      setActualQty("");
      setExpectedQty(check.actual_qty);
      await Promise.all([loadChecks(), loadProducts()]);
    } catch (err) {
      setFormError(extractErrorMessage(err, "Не вдалося зберегти результат інвентаризації"));
    } finally {
      setIsSubmitting(false);
    }
  }

  const difference = expectedQty !== null && actualQty !== "" ? Number(actualQty) - expectedQty : null;

  return (
    <div>
      <h1 className="mb-4 text-xl font-semibold text-gray-900">Інвентаризація</h1>

      <form
        onSubmit={handleSubmit}
        className="mb-8 rounded-lg border border-gray-200 bg-white p-4"
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <label className="mb-1 block text-sm font-medium text-gray-700">Товар</label>
            <select
              required
              value={productId}
              onChange={(e) => handleProductChange(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            >
              <option value="">— оберіть товар —</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.sku} · {product.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Очікується</label>
            <div className="w-28 rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-right text-sm tabular-nums text-gray-600">
              {expectedQty ?? "—"}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Фактично</label>
            <input
              required
              type="number"
              min="0"
              step="1"
              disabled={expectedQty === null}
              value={actualQty}
              onChange={(e) => setActualQty(e.target.value)}
              className="w-28 rounded-md border border-gray-300 px-3 py-2 text-right text-sm tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:bg-gray-50"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Різниця</label>
            <div className="w-28 px-3 py-2 text-right text-sm">
              {difference === null ? <span className="text-gray-400">—</span> : <DifferenceCell difference={difference} />}
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || expectedQty === null}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60"
          >
            {isSubmitting ? "Збереження..." : "Зберегти"}
          </button>
        </div>

        {formError && <p className="mt-3 text-sm text-status-danger">{formError}</p>}
        {successMessage && <p className="mt-3 text-sm text-status-ok">{successMessage}</p>}
      </form>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-semibold text-gray-900">Історія переобліків</h2>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-500">Товар</label>
            <select
              value={productFilter}
              onChange={(e) => {
                setProductFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            >
              <option value="">Усі товари</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.sku}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-500">Від</label>
            <input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-500">До</label>
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
        </div>
      </div>

      {error && <p className="mb-4 text-sm text-status-danger">{error}</p>}

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs font-medium uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Дата</th>
              <th className="px-4 py-3">Товар</th>
              <th className="px-4 py-3">Провів</th>
              <th className="px-4 py-3 text-right">Очікувалось</th>
              <th className="px-4 py-3 text-right">Фактично</th>
              <th className="px-4 py-3 text-right">Різниця</th>
              <th className="px-4 py-3">Коригування</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {isLoading && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-gray-400">
                  Завантаження...
                </td>
              </tr>
            )}
            {!isLoading && checks.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-gray-400">
                  Переобліків ще не було
                </td>
              </tr>
            )}
            {checks.map((check) => (
              <tr key={check.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 whitespace-nowrap text-gray-600">{formatDate(check.created_at)}</td>
                <td className="px-4 py-3 text-gray-900">
                  <span className="font-mono text-xs text-gray-500">{check.product.sku}</span> {check.product.name}
                </td>
                <td className="px-4 py-3 text-gray-600">{check.user.full_name}</td>
                <td className="px-4 py-3 text-right tabular-nums text-gray-600">{check.expected_qty}</td>
                <td className="px-4 py-3 text-right tabular-nums text-gray-900">{check.actual_qty}</td>
                <td className="px-4 py-3 text-right">
                  <DifferenceCell difference={check.difference} />
                </td>
                <td className="px-4 py-3">
                  {check.transaction_id ? (
                    <Link
                      to={`/transactions/${check.transaction_id}`}
                      className="text-sm font-medium text-accent hover:text-accent-hover"
                    >
                      Накладна
                    </Link>
                  ) : (
                    <span className="text-sm text-gray-400">не потрібне</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-gray-500">
        <span>Усього: {total}</span>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="rounded-md border border-gray-300 px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
          >
            Назад
          </button>
          <span>
            {page} / {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="rounded-md border border-gray-300 px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
          >
            Далі
          </button>
        </div>
      </div>
    </div>
  );
}
