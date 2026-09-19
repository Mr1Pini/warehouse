import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import TransactionForm from "../components/TransactionForm";
import TransactionTypeBadge, { transactionTypeLabels } from "../components/TransactionTypeBadge";
import { extractErrorMessage } from "../api/errors";
import { fetchTransactions } from "../api/transactions";
import { fetchProducts } from "../api/products";
import { fetchSuppliers } from "../api/suppliers";
import type { Product, Supplier, Transaction } from "../api/types";

type FormType = "INCOMING" | "OUTGOING" | "WRITE_OFF";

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

export default function Transactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [openForm, setOpenForm] = useState<FormType | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadTransactions() {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchTransactions({
        page,
        type: typeFilter || undefined,
        from: from || undefined,
        to: to || undefined,
      });
      setTransactions(data.items);
      setTotalPages(data.total_pages);
      setTotal(data.total);
    } catch (err) {
      setError(extractErrorMessage(err, "Не вдалося завантажити операції"));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadTransactions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, typeFilter, from, to]);

  // Довідники для форм: актуальні залишки й ціни підтягуються при кожному відкритті сторінки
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
    setOpenForm(null);
    await Promise.all([loadTransactions(), loadReferences()]);
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-gray-900">Операції</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setOpenForm("INCOMING")}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
          >
            Прихід
          </button>
          <button
            onClick={() => setOpenForm("OUTGOING")}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
          >
            Продаж
          </button>
          <button
            onClick={() => setOpenForm("WRITE_OFF")}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Списання
          </button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500">Тип</label>
          <select
            value={typeFilter}
            onChange={(e) => changeFilter(setTypeFilter, e.target.value)}
            className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          >
            <option value="">Усі типи</option>
            {Object.entries(transactionTypeLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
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

        {(typeFilter || from || to) && (
          <button
            onClick={() => {
              setTypeFilter("");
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
              <th className="px-4 py-3">Тип</th>
              <th className="px-4 py-3">Контрагент / причина</th>
              <th className="px-4 py-3">Оформив</th>
              <th className="px-4 py-3 text-right">Позицій</th>
              <th className="px-4 py-3 text-right">Сума</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {isLoading && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-gray-400">
                  Завантаження...
                </td>
              </tr>
            )}
            {!isLoading && transactions.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-gray-400">
                  Операцій не знайдено
                </td>
              </tr>
            )}
            {transactions.map((transaction) => (
              <tr key={transaction.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 whitespace-nowrap text-gray-600">
                  <Link to={`/transactions/${transaction.id}`} className="hover:text-accent">
                    {formatDate(transaction.created_at)}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <TransactionTypeBadge type={transaction.type} />
                </td>
                <td className="px-4 py-3 text-gray-900">{counterparty(transaction)}</td>
                <td className="px-4 py-3 text-gray-600">{transaction.user.full_name}</td>
                <td className="px-4 py-3 text-right tabular-nums text-gray-600">{transaction.items.length}</td>
                <td className="px-4 py-3 text-right tabular-nums font-medium text-gray-900">
                  {transaction.total_amount.toFixed(2)}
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

      {openForm && (
        <TransactionForm
          type={openForm}
          products={products}
          suppliers={suppliers}
          onClose={() => setOpenForm(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
