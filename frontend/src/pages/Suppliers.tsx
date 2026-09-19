import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Modal from "../components/Modal";
import { extractErrorMessage } from "../api/errors";
import { createSupplier, deleteSupplier, fetchSuppliers, updateSupplier } from "../api/suppliers";
import type { Supplier } from "../api/types";
import { useAuth } from "../context/AuthContext";

interface FormState {
  name: string;
  contact_info: string;
}

const emptyForm: FormState = { name: "", contact_info: "" };

export default function Suppliers() {
  const { user } = useAuth();
  const canWrite = user?.role === "ADMIN" || user?.role === "MANAGER";

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function loadSuppliers() {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchSuppliers();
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

  function openCreateModal() {
    setEditingSupplier(null);
    setForm(emptyForm);
    setFormError(null);
    setIsModalOpen(true);
  }

  function openEditModal(supplier: Supplier) {
    setEditingSupplier(supplier);
    setForm({ name: supplier.name, contact_info: supplier.contact_info ?? "" });
    setFormError(null);
    setIsModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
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
      await loadSuppliers();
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
      await loadSuppliers();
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

      {error && <p className="mb-4 text-sm text-status-danger">{error}</p>}

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs font-medium uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Назва</th>
              <th className="px-4 py-3">Контакти</th>
              <th className="px-4 py-3 text-right">Рейтинг</th>
              {canWrite && <th className="px-4 py-3 text-right">Дії</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {isLoading && (
              <tr>
                <td colSpan={canWrite ? 4 : 3} className="px-4 py-6 text-center text-gray-400">
                  Завантаження...
                </td>
              </tr>
            )}
            {!isLoading && suppliers.length === 0 && (
              <tr>
                <td colSpan={canWrite ? 4 : 3} className="px-4 py-6 text-center text-gray-400">
                  Постачальників ще немає
                </td>
              </tr>
            )}
            {suppliers.map((supplier) => (
              <tr key={supplier.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 text-gray-900">{supplier.name}</td>
                <td className="px-4 py-3 text-gray-600">{supplier.contact_info || "—"}</td>
                <td className="px-4 py-3 text-right tabular-nums text-gray-600">
                  {supplier.rating === null ? "—" : `${supplier.rating.toFixed(1)}%`}
                </td>
                {canWrite && (
                  <td className="px-4 py-3 text-right">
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
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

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
              <input
                value={form.contact_info}
                onChange={(e) => setForm({ ...form, contact_info: e.target.value })}
                placeholder="Телефон, email тощо"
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
