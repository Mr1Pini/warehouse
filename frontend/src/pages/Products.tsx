import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Modal from "../components/Modal";
import DeficitBadge, { stockStatus } from "../components/DeficitBadge";
import { extractErrorMessage } from "../api/errors";
import { createProduct, fetchProducts, updateProduct } from "../api/products";
import { fetchSuppliers } from "../api/suppliers";
import type { Product, Supplier } from "../api/types";
import { useAuth } from "../context/AuthContext";

const MARKUP = 1.3;

interface FormState {
  sku: string;
  name: string;
  category: string;
  purchase_price: string;
  selling_price: string;
  min_threshold: string;
  supplier_id: string;
}

const emptyForm: FormState = {
  sku: "",
  name: "",
  category: "",
  purchase_price: "",
  selling_price: "",
  min_threshold: "0",
  supplier_id: "",
};

export default function Products() {
  const { user } = useAuth();
  const canWrite = user?.role === "ADMIN" || user?.role === "MANAGER";

  const [products, setProducts] = useState<Product[]>([]);
  const [allCategories, setAllCategories] = useState<string[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [statusSort, setStatusSort] = useState<"asc" | "desc" | null>(null);
  const [showInactive, setShowInactive] = useState(false);

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [sellingPriceTouched, setSellingPriceTouched] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function loadProducts(query: { search?: string; category?: string } = {}) {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchProducts(query);
      setProducts(data);
      if (!query.search && !query.category) {
        setAllCategories(Array.from(new Set(data.map((p) => p.category))).sort());
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Не вдалося завантажити товари"));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
    fetchSuppliers().then(setSuppliers).catch(() => {});
  }, []);

  // Debounced server-side пошук/фільтр за query-параметрами
  useEffect(() => {
    const timeout = setTimeout(() => {
      loadProducts({ search: search || undefined, category: category || undefined });
    }, 300);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, category]);

  const categoryOptions = useMemo(() => allCategories, [allCategories]);

  const statusRank: Record<ReturnType<typeof stockStatus>, number> = { danger: 0, warning: 1, ok: 2 };

  const inactiveCount = useMemo(() => products.filter((p) => !p.is_active).length, [products]);

  const displayedProducts = useMemo(() => {
    const visible = showInactive ? products : products.filter((p) => p.is_active);
    if (!statusSort) return visible;
    return [...visible].sort((a, b) => {
      const rankA = statusRank[stockStatus(a.quantity, a.min_threshold)];
      const rankB = statusRank[stockStatus(b.quantity, b.min_threshold)];
      return statusSort === "asc" ? rankA - rankB : rankB - rankA;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, statusSort, showInactive]);

  function toggleStatusSort() {
    setStatusSort((prev) => (prev === null ? "asc" : prev === "asc" ? "desc" : null));
  }

  function openCreateModal() {
    setEditingProduct(null);
    setForm(emptyForm);
    setSellingPriceTouched(false);
    setFormError(null);
    setIsModalOpen(true);
  }

  function openEditModal(product: Product) {
    setEditingProduct(product);
    setForm({
      sku: product.sku,
      name: product.name,
      category: product.category,
      purchase_price: String(product.purchase_price),
      selling_price: String(product.selling_price),
      min_threshold: String(product.min_threshold),
      supplier_id: product.supplier_id ?? "",
    });
    setSellingPriceTouched(true);
    setFormError(null);
    setIsModalOpen(true);
  }

  function handlePurchasePriceChange(value: string) {
    setForm((prev) => {
      const next = { ...prev, purchase_price: value };
      if (!sellingPriceTouched) {
        const parsed = Number(value);
        next.selling_price = value && !Number.isNaN(parsed) ? (parsed * MARKUP).toFixed(2) : "";
      }
      return next;
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (editingProduct && !window.confirm(`Зберегти зміни в товарі "${form.name}"?`)) {
      return;
    }

    setFormError(null);
    setIsSubmitting(true);
    try {
      const payload = {
        sku: form.sku,
        name: form.name,
        category: form.category,
        purchase_price: Number(form.purchase_price),
        selling_price: Number(form.selling_price),
        min_threshold: Number(form.min_threshold),
        supplier_id: form.supplier_id || null,
      };
      if (editingProduct) {
        await updateProduct(editingProduct.id, payload);
      } else {
        await createProduct(payload);
      }
      setIsModalOpen(false);
      await loadProducts({ search: search || undefined, category: category || undefined });
    } catch (err) {
      setFormError(extractErrorMessage(err, "Не вдалося зберегти товар"));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function toggleActive(product: Product) {
    if (product.is_active && !window.confirm(`Деактивувати товар "${product.name}"?`)) {
      return;
    }

    try {
      await updateProduct(product.id, { is_active: !product.is_active });
      await loadProducts({ search: search || undefined, category: category || undefined });
    } catch (err) {
      setError(extractErrorMessage(err, "Не вдалося змінити статус товару"));
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-gray-900">Товари</h1>
        {canWrite && (
          <button
            onClick={openCreateModal}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
          >
            Додати товар
          </button>
        )}
      </div>

      <div className="mb-4 flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Пошук за назвою або SKU..."
          className="w-64 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
        >
          <option value="">Усі категорії</option>
          {categoryOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        {inactiveCount > 0 && (
          <button
            onClick={() => setShowInactive((prev) => !prev)}
            className={`rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
              showInactive
                ? "border-accent bg-indigo-50 text-accent"
                : "border-gray-300 bg-white text-gray-600 hover:bg-gray-50"
            }`}
          >
            {showInactive ? "Приховати деактивовані" : `Показати деактивовані (${inactiveCount})`}
          </button>
        )}
      </div>

      {error && <p className="mb-4 text-sm text-status-danger">{error}</p>}

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs font-medium uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Назва</th>
              <th className="px-4 py-3">Категорія</th>
              <th className="px-4 py-3 text-right">Закупівля</th>
              <th className="px-4 py-3 text-right">Продаж</th>
              <th className="px-4 py-3 text-right">Залишок</th>
              <th className="px-4 py-3 text-right">Поріг</th>
              <th className="px-4 py-3">
                <button
                  onClick={toggleStatusSort}
                  className="flex items-center gap-1 text-xs font-medium uppercase text-gray-500 hover:text-gray-700"
                  title="Сортувати за статусом"
                >
                  Статус
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={statusSort ? "text-accent" : "text-gray-300"}
                  >
                    {statusSort === "asc" ? <path d="m6 15 6-6 6 6" /> : statusSort === "desc" ? <path d="m6 9 6 6 6-6" /> : <path d="M8 9l4-4 4 4M8 15l4 4 4-4" />}
                  </svg>
                </button>
              </th>
              {canWrite && <th className="px-4 py-3 text-right">Дії</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {isLoading && (
              <tr>
                <td colSpan={canWrite ? 9 : 8} className="px-4 py-6 text-center text-gray-400">
                  Завантаження...
                </td>
              </tr>
            )}
            {!isLoading && displayedProducts.length === 0 && (
              <tr>
                <td colSpan={canWrite ? 9 : 8} className="px-4 py-6 text-center text-gray-400">
                  Товарів не знайдено
                </td>
              </tr>
            )}
            {displayedProducts.map((product) => {
              const status = stockStatus(product.quantity, product.min_threshold);
              return (
                <tr
                  key={product.id}
                  className={`hover:bg-gray-50 ${!product.is_active ? "opacity-50" : ""}`}
                >
                  <td className="px-4 py-3 font-mono text-xs text-gray-600">{product.sku}</td>
                  <td className="px-4 py-3 text-gray-900">{product.name}</td>
                  <td className="px-4 py-3 text-gray-600">{product.category}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-600">
                    {product.purchase_price.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-600">
                    {product.selling_price.toFixed(2)}
                  </td>
                  <td
                    className={`px-4 py-3 text-right tabular-nums font-medium ${
                      status === "danger"
                        ? "text-status-danger"
                        : status === "warning"
                          ? "text-status-warning"
                          : "text-gray-900"
                    }`}
                  >
                    {product.quantity}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-500">{product.min_threshold}</td>
                  <td className="px-4 py-3">
                    <DeficitBadge quantity={product.quantity} minThreshold={product.min_threshold} />
                  </td>
                  {canWrite && (
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => openEditModal(product)}
                        className="mr-3 text-sm font-medium text-accent hover:text-accent-hover"
                      >
                        Редагувати
                      </button>
                      <button
                        onClick={() => toggleActive(product)}
                        className="text-sm font-medium text-gray-500 hover:text-gray-700"
                      >
                        {product.is_active ? "Деактивувати" : "Активувати"}
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <Modal title={editingProduct ? "Редагувати товар" : "Новий товар"} onClose={() => setIsModalOpen(false)}>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">SKU</label>
                <input
                  required
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Категорія</label>
                <input
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Назва</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Закупівельна ціна</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={form.purchase_price}
                  onChange={(e) => handlePurchasePriceChange(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Ціна продажу <span className="text-gray-400">(×{MARKUP})</span>
                </label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={form.selling_price}
                  onChange={(e) => {
                    setSellingPriceTouched(true);
                    setForm({ ...form, selling_price: e.target.value });
                  }}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Поріг дефіциту</label>
                <input
                  required
                  type="number"
                  step="1"
                  min="0"
                  value={form.min_threshold}
                  onChange={(e) => setForm({ ...form, min_threshold: e.target.value })}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Постачальник</label>
                <select
                  value={form.supplier_id}
                  onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                >
                  <option value="">— без постачальника —</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {formError && <p className="text-sm text-status-danger">{formError}</p>}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60"
            >
              {isSubmitting ? "Збереження..." : "Зберегти"}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
