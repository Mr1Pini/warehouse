import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import TransactionForm from "../components/TransactionForm";
import { extractErrorMessage } from "../api/errors";
import { fetchTransactions } from "../api/transactions";
import { fetchProducts } from "../api/products";
import { fetchSuppliers } from "../api/suppliers";
import type { Product, Supplier, Transaction, TransactionType } from "../api/types";

interface Props {
  type: TransactionType;
}

const config: Record<
  TransactionType,
  { title: string; counterpartyLabel: string; searchPlaceholder: string; createLabel: string }
> = {
  INCOMING: {
    title: "Прихід",
    counterpartyLabel: "Постачальник",
    searchPlaceholder: "Пошук за постачальником...",
    createLabel: "Новий прихід",
  },
  OUTGOING: {
    title: "Продаж",
    counterpartyLabel: "Клієнт",
    searchPlaceholder: "Пошук за клієнтом...",
    createLabel: "Новий продаж",
  },
  WRITE_OFF: {
    title: "Списання",
    counterpartyLabel: "Причина",
    searchPlaceholder: "Пошук за причиною...",
    createLabel: "Нове списання",
  },
  ADJUSTMENT: {
    title: "Коригування",
    counterpartyLabel: "Причина",
    searchPlaceholder: "Пошук...",
    createLabel: "",
  },
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("uk-UA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function counterparty(transaction: Transaction): string {
  return transaction.supplier?.name || transaction.client_name || transaction.reason || "—";
}

function productSummary(transaction: Transaction): { text: string; title: string } {
  const items = transaction.items;
  if (items.length === 0) return { text: "—", title: "" };
  const names = items.map((item) => `${item.product.sku} · ${item.product.name}`);
  const text = items.length === 1 ? items[0].product.name : `${items[0].product.name} і ще ${items.length - 1}`;
  return { text, title: names.join("\n") };
}

function hasShortDelivery(transaction: Transaction): boolean {
  return transaction.items.some(
    (item) => item.ordered_quantity !== null && item.quantity < item.ordered_quantity,
  );
}

export default function TransactionTypeList({ type }: Props) {
  const { title, counterpartyLabel, searchPlaceholder, createLabel } = config[type];
  const isIncoming = type === "INCOMING";

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [productId, setProductId] = useState("");

  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadTransactions() {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchTransactions({
        type,
        page,
        from: from || undefined,
        to: to || undefined,
        search: search || undefined,
        product_id: productId || undefined,
      });
      setTransactions(data.items);
      setTotal(data.total);
      setTotalPages(data.total_pages);
    } catch (err) {
      setError(extractErrorMessage(err, "Не вдалося завантажити операції"));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  useEffect(() => {
    const timeout = setTimeout(loadTransactions, 300);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, page, from, to, search, productId]);

  async function loadReferences() {
    const [productList, supplierList] = await Promise.all([fetchProducts(), fetchSuppliers()]);
    setProducts(productList);
    setSuppliers(supplierList);
  }

  useEffect(() => {
    loadReferences().catch(() => {});
  }, []);

  function changeFilter(setter: (value: string) => void, value: string) {
    setter(value);
    setPage(1);
  }

  async function handleSaved() {
    setIsFormOpen(false);
    await Promise.all([loadTransactions(), loadReferences()]);
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/transactions" className="text-sm font-medium text-accent hover:text-accent-hover">
            ← Усі операції
          </Link>
          <h1 className="mt-1 text-xl font-semibold text-gray-900">{title}</h1>
        </div>

        <button
          onClick={() => setIsFormOpen(true)}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
        >
          {createLabel}
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500">{counterpartyLabel}</label>
          <input
            value={search}
            onChange={(e) => changeFilter(setSearch, e.target.value)}
            placeholder={searchPlaceholder}
            className="w-56 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500">Товар</label>
          <select
            value={productId}
            onChange={(e) => changeFilter(setProductId, e.target.value)}
            className="w-48 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          >
            <option value="">Усі товари</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.sku} · {product.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500">Від</label>
          <input
            type="date"
            value={from}
            onChange={(e) => changeFilter(setFrom, e.target.value)}
            className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500">До</label>
          <input
            type="date"
            value={to}
            onChange={(e) => changeFilter(setTo, e.target.value)}
            className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          />
        </div>

        {(search || productId || from || to) && (
          <button
            onClick={() => {
              setSearch("");
              setProductId("");
              setFrom("");
              setTo("");
              setPage(1);
            }}
            className="px-2 py-2 text-sm font-medium text-gray-500 hover:text-gray-700"
          >
            Скинути
          </button>
        )}
      </div>

      {error && <p className="mb-4 text-sm text-status-danger">{error}</p>}

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs font-medium uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Дата</th>
              <th className="px-4 py-3">{counterpartyLabel}</th>
              <th className="px-4 py-3">Оформив</th>
              <th className="px-4 py-3">Товар</th>
              <th className="px-4 py-3 text-right">Позицій</th>
              <th className="px-4 py-3 text-right">Сума</th>
              <th className="px-4 py-3 text-right">Накладна</th>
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
            {!isLoading && transactions.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-gray-400">
                  Операцій не знайдено
                </td>
              </tr>
            )}
            {transactions.map((transaction) => {
              const product = productSummary(transaction);
              const shortDelivery = isIncoming && hasShortDelivery(transaction);
              return (
                <tr key={transaction.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 whitespace-nowrap text-gray-600">{formatDate(transaction.created_at)}</td>
                  <td className="px-4 py-3 text-gray-900">{counterparty(transaction)}</td>
                  <td className="px-4 py-3 text-gray-600">{transaction.user.full_name}</td>
                  <td className="px-4 py-3 text-gray-700" title={product.title}>
                    {product.text}
                    {shortDelivery && (
                      <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-status-warning">
                        недопоставка
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-600">{transaction.items.length}</td>
                  <td className="px-4 py-3 text-right tabular-nums font-medium text-gray-900">
                    {transaction.total_amount.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/transactions/${transaction.id}`}
                      className="text-sm font-medium text-accent hover:text-accent-hover"
                    >
                      Накладна →
                    </Link>
                  </td>
                </tr>
              );
            })}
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

      {isFormOpen && (type === "INCOMING" || type === "OUTGOING" || type === "WRITE_OFF") && (
        <TransactionForm
          type={type}
          products={products}
          suppliers={suppliers}
          onClose={() => setIsFormOpen(false)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
