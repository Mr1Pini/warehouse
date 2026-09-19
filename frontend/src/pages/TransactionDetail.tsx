import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import TransactionTypeBadge from "../components/TransactionTypeBadge";
import { extractErrorMessage } from "../api/errors";
import { downloadFile } from "../api/download";
import { fetchTransaction } from "../api/transactions";
import type { Transaction } from "../api/types";

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase text-gray-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-gray-900">{value}</dd>
    </div>
  );
}

export default function TransactionDetail() {
  const { id } = useParams<{ id: string }>();
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<"pdf" | "excel" | null>(null);

  useEffect(() => {
    if (!id) return;
    setIsLoading(true);
    fetchTransaction(id)
      .then(setTransaction)
      .catch((err) => setError(extractErrorMessage(err, "Не вдалося завантажити накладну")))
      .finally(() => setIsLoading(false));
  }, [id]);

  async function handleExport(format: "pdf" | "excel") {
    if (!id) return;
    setExporting(format);
    setError(null);
    try {
      await downloadFile(
        `/transactions/${id}/export`,
        { format },
        `invoice-${id.slice(0, 8)}.${format === "pdf" ? "pdf" : "xlsx"}`,
      );
    } catch (err) {
      setError(extractErrorMessage(err, "Не вдалося сформувати файл"));
    } finally {
      setExporting(null);
    }
  }

  if (isLoading) {
    return <p className="text-sm text-gray-400">Завантаження...</p>;
  }

  if (error || !transaction) {
    return (
      <div>
        <p className="mb-4 text-sm text-status-danger">{error ?? "Накладну не знайдено"}</p>
        <Link to="/transactions" className="text-sm font-medium text-accent hover:text-accent-hover">
          ← До списку операцій
        </Link>
      </div>
    );
  }

  const showOrdered = transaction.type === "INCOMING";

  return (
    <div>
      <Link to="/transactions" className="mb-4 inline-block text-sm font-medium text-accent hover:text-accent-hover">
        ← До списку операцій
      </Link>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-semibold text-gray-900">Накладна</h1>
          <TransactionTypeBadge type={transaction.type} />
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => handleExport("pdf")}
            disabled={exporting !== null}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60"
          >
            {exporting === "pdf" ? "Формування..." : "Завантажити PDF"}
          </button>
          <button
            onClick={() => handleExport("excel")}
            disabled={exporting !== null}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
          >
            {exporting === "excel" ? "Формування..." : "Завантажити Excel"}
          </button>
        </div>
      </div>

      {error && <p className="mb-4 text-sm text-status-danger">{error}</p>}

      <dl className="mb-6 grid grid-cols-2 gap-4 rounded-lg border border-gray-200 bg-white p-4 sm:grid-cols-4">
        <DetailRow label="Дата" value={new Date(transaction.created_at).toLocaleString("uk-UA")} />
        <DetailRow label="Оформив" value={transaction.user.full_name} />
        {transaction.supplier && <DetailRow label="Постачальник" value={transaction.supplier.name} />}
        {transaction.client_name && <DetailRow label="Клієнт" value={transaction.client_name} />}
        {transaction.reason && <DetailRow label="Причина" value={transaction.reason} />}
        {transaction.inventory_check && (
          <>
            <DetailRow label="Очікувалось" value={String(transaction.inventory_check.expected_qty)} />
            <DetailRow label="Фактично" value={String(transaction.inventory_check.actual_qty)} />
            <DetailRow
              label="Різниця"
              value={
                transaction.inventory_check.difference > 0
                  ? `+${transaction.inventory_check.difference}`
                  : String(transaction.inventory_check.difference)
              }
            />
          </>
        )}
        <DetailRow label="Номер" value={transaction.id} />
      </dl>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs font-medium uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Товар</th>
              <th className="px-4 py-3">Категорія</th>
              {showOrdered && <th className="px-4 py-3 text-right">Замовлено</th>}
              <th className="px-4 py-3 text-right">Кількість</th>
              <th className="px-4 py-3 text-right">Ціна</th>
              <th className="px-4 py-3 text-right">Сума</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {transaction.items.map((item) => {
              const isShortDelivery =
                item.ordered_quantity !== null && item.quantity < item.ordered_quantity;
              return (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-mono text-xs text-gray-600">{item.product.sku}</td>
                  <td className="px-4 py-3 text-gray-900">{item.product.name}</td>
                  <td className="px-4 py-3 text-gray-600">{item.product.category}</td>
                  {showOrdered && (
                    <td className="px-4 py-3 text-right tabular-nums text-gray-600">
                      {item.ordered_quantity ?? "—"}
                    </td>
                  )}
                  <td
                    className={`px-4 py-3 text-right tabular-nums font-medium ${
                      isShortDelivery ? "text-status-warning" : "text-gray-900"
                    }`}
                  >
                    {item.quantity}
                    {isShortDelivery && <span className="ml-1 text-xs font-normal">недопоставка</span>}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-600">{item.price.toFixed(2)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-900">{item.total.toFixed(2)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="border-t border-gray-200 bg-gray-50">
            <tr>
              <td colSpan={showOrdered ? 6 : 5} className="px-4 py-3 text-right text-sm font-medium text-gray-700">
                Разом
              </td>
              <td className="px-4 py-3 text-right tabular-nums text-sm font-semibold text-gray-900">
                {transaction.total_amount.toFixed(2)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
