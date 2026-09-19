import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Modal from "../components/Modal";
import SupplierRatingBadge, { ratingTier, ratingTierLabels } from "../components/SupplierRatingBadge";
import type { RatingTier } from "../components/SupplierRatingBadge";
import { extractErrorMessage } from "../api/errors";
import { createSupplier, deleteSupplier, fetchSuppliers, updateSupplier } from "../api/suppliers";
import type { Supplier } from "../api/types";
import { useAuth } from "../context/AuthContext";

interface FormState {
  name: string;
  contact_info: string;
}

const emptyForm: FormState = { name: "", contact_info: "" };

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("uk-UA", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("uk-UA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const ratingFilterOptions: RatingTier[] = ["high", "mid", "low", "none"];

export default function Suppliers() {
  const { user } = useAuth();
  const canWrite = user?.role === "ADMIN" || user?.role === "MANAGER";

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [ratingFilter, setRatingFilter] = useState<RatingTier | "">("");

  const [viewingSupplier, setViewingSupplier] = useState<Supplier | null>(null);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function loadSuppliers(searchValue?: string) {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchSuppliers(searchValue || undefined);
      setSuppliers(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Не вдалося завантажити постачальників"));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadSuppliers();
  }, []);

  // Debounced server-side пошук за назвою — той самий патерн, що й на сторінці товарів
  useEffect(() => {
    const timeout = setTimeout(() => loadSuppliers(search), 300);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const displayedSuppliers = useMemo(() => {
    if (!ratingFilter) return suppliers;
    return suppliers.filter((s) => ratingTier(s.rating) === ratingFilter);
  }, [suppliers, ratingFilter]);

  function openCreateModal() {
    setEditingSupplier(null);
    setForm(emptyForm);
    setFormError(null);
    setIsModalOpen(true);
  }

  function openEditModal(supplier: Supplier) {
    setViewingSupplier(null);
    setEditingSupplier(supplier);
    setForm({ name: supplier.name, contact_info: supplier.contact_info ?? "" });
    setFormError(null);
    setIsModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (editingSupplier && !window.confirm(`Зберегти зміни в постачальнику "${form.name}"?`)) {
      return;
    }

    setFormError(null);
    setIsSubmitting(true);
    try {
      const payload = { name: form.name, contact_info: form.contact_info || null };
      if (editingSupplier) {
        await updateSupplier(editingSupplier.id, payload);
      } else {
        await createSupplier(payload);
      }
      setIsModalOpen(false);
      await loadSuppliers(search);
    } catch (err) {
      setFormError(extractErrorMessage(err, "Не вдалося зберегти постачальника"));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(supplier: Supplier) {
    if (!window.confirm(`Видалити постачальника "${supplier.name}"?`)) return;
    try {
      await deleteSupplier(supplier.id);
      await loadSuppliers(search);
    } catch (err) {
      setError(extractErrorMessage(err, "Не вдалося видалити постачальника"));
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-900">Постачальники</h1>
        {canWrite && (
          <button
            onClick={openCreateModal}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
          >
            Додати постачальника
          </button>
        )}
      </div>

      <div className="mb-4 flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Пошук за назвою..."
          className="w-64 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
        />
        <select
          value={ratingFilter}
          onChange={(e) => setRatingFilter(e.target.value as RatingTier | "")}
          className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
        >
          <option value="">Усі рейтинги</option>
          {ratingFilterOptions.map((tier) => (
            <option key={tier} value={tier}>
              {ratingTierLabels[tier]}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="mb-4 text-sm text-status-danger">{error}</p>}

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs font-medium uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Назва</th>
              <th className="px-4 py-3">Створено</th>
              <th className="px-4 py-3">Рейтинг</th>
              <th className="px-4 py-3 text-right">Дії</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {isLoading && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-gray-400">
                  Завантаження...
                </td>
              </tr>
            )}
            {!isLoading && displayedSuppliers.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-gray-400">
                  Постачальників не знайдено
                </td>
              </tr>
            )}
            {displayedSuppliers.map((supplier) => (
              <tr key={supplier.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 text-gray-900">{supplier.name}</td>
                <td className="px-4 py-3 text-gray-600">{formatDate(supplier.created_at)}</td>
                <td className="px-4 py-3">
                  <SupplierRatingBadge rating={supplier.rating} />
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => setViewingSupplier(supplier)}
                    className="mr-3 text-sm font-medium text-accent hover:text-accent-hover"
                  >
                    Детальніше
                  </button>
                  {canWrite && (
                    <>
                      <button
                        onClick={() => openEditModal(supplier)}
                        className="mr-3 text-sm font-medium text-accent hover:text-accent-hover"
                      >
                        Редагувати
                      </button>
                      <button
                        onClick={() => handleDelete(supplier)}
                        className="text-sm font-medium text-status-danger hover:opacity-80"
                      >
                        Видалити
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {viewingSupplier && (
        <Modal title={viewingSupplier.name} onClose={() => setViewingSupplier(null)}>
          <dl className="space-y-3">
            <div>
              <dt className="text-xs font-medium uppercase text-gray-500">Контактна інформація</dt>
              <dd className="mt-0.5 whitespace-pre-wrap text-sm text-gray-900">
                {viewingSupplier.contact_info || "Не вказано"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-gray-500">Рейтинг виконання поставок</dt>
              <dd className="mt-1">
                <SupplierRatingBadge rating={viewingSupplier.rating} />
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase text-gray-500">Дата створення</dt>
              <dd className="mt-0.5 text-sm text-gray-900">{formatDateTime(viewingSupplier.created_at)}</dd>
            </div>
          </dl>

          {canWrite && (
            <button
              onClick={() => openEditModal(viewingSupplier)}
              className="mt-5 w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
            >
              Редагувати
            </button>
          )}
        </Modal>
      )}

      {isModalOpen && (
        <Modal
          title={editingSupplier ? "Редагувати постачальника" : "Новий постачальник"}
          onClose={() => setIsModalOpen(false)}
        >
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Назва</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Контактна інформація</label>
              <textarea
                value={form.contact_info}
                onChange={(e) => setForm({ ...form, contact_info: e.target.value })}
                placeholder="Телефон, email тощо"
                rows={3}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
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
