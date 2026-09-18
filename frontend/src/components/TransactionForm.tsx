import { useState } from "react";
import type { FormEvent } from "react";
import Modal from "./Modal";
import { transactionTypeLabels } from "./TransactionTypeBadge";
import { extractErrorMessage } from "../api/errors";
import { createIncoming, createOutgoing, createWriteOff } from "../api/transactions";
import type { Product, Supplier } from "../api/types";

type FormType = "INCOMING" | "OUTGOING" | "WRITE_OFF";

interface RowState {
  product_id: string;
  ordered_quantity: string;
  quantity: string;
  price: string;
}

const emptyRow: RowState = { product_id: "", ordered_quantity: "", quantity: "", price: "" };

interface Props {
  type: FormType;
  products: Product[];
  suppliers: Supplier[];
  onClose: () => void;
  onSaved: () => void;
}

export default function TransactionForm({ type, products, suppliers, onClose, onSaved }: Props) {
  const [supplierId, setSupplierId] = useState("");
  const [clientName, setClientName] = useState("");
  const [reason, setReason] = useState("");
  const [rows, setRows] = useState<RowState[]>([{ ...emptyRow }]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const availableProducts = products.filter((product) => product.is_active);
  const showOrdered = type === "INCOMING";
  const showPrice = type !== "WRITE_OFF";

  function updateRow(index: number, patch: Partial<RowState>) {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function handleProductChange(index: number, productId: string) {
    const product = availableProducts.find((p) => p.id === productId);
    const defaultPrice = product
      ? type === "OUTGOING"
        ? product.selling_price
        : product.purchase_price
      : 0;
    updateRow(index, { product_id: productId, price: product ? String(defaultPrice) : "" });
  }

  function handleOrderedChange(index: number, value: string) {
    // Зазвичай приймають стільки ж, скільки замовили — підставляємо як чернетку,
    // поки комірник не ввів фактичну кількість вручну.
    const row = rows[index];
    updateRow(index, { ordered_quantity: value, ...(row.quantity ? {} : { quantity: value }) });
  }

  function stockOf(productId: string): number | null {
    const product = availableProducts.find((p) => p.id === productId);
    return product ? product.quantity : null;
  }

  const total = rows.reduce((sum, row) => {
    const qty = Number(row.quantity) || 0;
    const price = Number(row.price) || 0;
    return sum + qty * price;
  }, 0);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const baseItems = rows.map((row) => ({
        product_id: row.product_id,
        quantity: Number(row.quantity),
        ...(showPrice && row.price ? { price: Number(row.price) } : {}),
      }));

      if (type === "INCOMING") {
        await createIncoming({
          supplier_id: supplierId,
          items: rows.map((row, i) => ({
            ...baseItems[i],
            ordered_quantity: Number(row.ordered_quantity),
          })),
        });
      } else if (type === "OUTGOING") {
        await createOutgoing({ client_name: clientName, items: baseItems });
      } else {
        await createWriteOff({ reason, items: baseItems });
      }

      onSaved();
    } catch (err) {
      setError(extractErrorMessage(err, "Не вдалося провести операцію"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal title={transactionTypeLabels[type]} onClose={onClose} wide>
      <form onSubmit={handleSubmit} className="space-y-4">
        {type === "INCOMING" && (
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Постачальник</label>
            <select
              required
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            >
              <option value="">— оберіть постачальника —</option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {type === "OUTGOING" && (
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Клієнт</label>
            <input
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Назва клієнта або ФОП"
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
        )}

        {type === "WRITE_OFF" && (
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Причина списання</label>
            <input
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Брак, пошкодження, строк придатності..."
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
        )}

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700">Позиції</span>
            <button
              type="button"
              onClick={() => setRows((prev) => [...prev, { ...emptyRow }])}
              className="text-sm font-medium text-accent hover:text-accent-hover"
            >
              + Додати позицію
            </button>
          </div>

          <div className="space-y-2">
            {rows.map((row, index) => {
              const stock = row.product_id ? stockOf(row.product_id) : null;
              return (
                <div key={index} className="flex items-start gap-2">
                  <div className="flex-1">
                    <select
                      required
                      value={row.product_id}
                      onChange={(e) => handleProductChange(index, e.target.value)}
                      className="w-full rounded-md border border-gray-300 px-2 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                    >
                      <option value="">— товар —</option>
                      {availableProducts.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.sku} · {product.name}
                        </option>
                      ))}
                    </select>
                    {type !== "INCOMING" && stock !== null && (
                      <span className="mt-0.5 block text-xs text-gray-400">у наявності: {stock}</span>
                    )}
                  </div>

                  {showOrdered && (
                    <input
                      required
                      type="number"
                      min="1"
                      step="1"
                      value={row.ordered_quantity}
                      onChange={(e) => handleOrderedChange(index, e.target.value)}
                      placeholder="замовл."
                      className="w-24 rounded-md border border-gray-300 px-2 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                    />
                  )}

                  <input
                    required
                    type="number"
                    min={showOrdered ? "0" : "1"}
                    step="1"
                    value={row.quantity}
                    onChange={(e) => updateRow(index, { quantity: e.target.value })}
                    placeholder={showOrdered ? "прийнято" : "к-сть"}
                    className="w-24 rounded-md border border-gray-300 px-2 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  />

                  {showPrice && (
                    <input
                      required
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={row.price}
                      onChange={(e) => updateRow(index, { price: e.target.value })}
                      placeholder="ціна"
                      className="w-28 rounded-md border border-gray-300 px-2 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                    />
                  )}

                  <button
                    type="button"
                    onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))}
                    disabled={rows.length === 1}
                    className="px-1 py-2 text-gray-400 hover:text-status-danger disabled:opacity-30"
                    aria-label="Видалити позицію"
                  >
                    ✕
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {showPrice && (
          <div className="flex justify-end text-sm text-gray-600">
            Сума: <span className="ml-2 font-semibold tabular-nums text-gray-900">{total.toFixed(2)}</span>
          </div>
        )}

        {error && <p className="text-sm text-status-danger">{error}</p>}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60"
        >
          {isSubmitting ? "Проведення..." : "Провести"}
        </button>
      </form>
    </Modal>
  );
}
