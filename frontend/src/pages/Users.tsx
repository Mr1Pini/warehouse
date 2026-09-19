import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Modal from "../components/Modal";
import { extractErrorMessage } from "../api/errors";
import { createUser, fetchUsers, updateUser } from "../api/users";
import type { AppUser } from "../api/types";
import type { Role } from "../context/AuthContext";

const roleLabels: Record<Role, string> = {
  ADMIN: "Адміністратор",
  MANAGER: "Менеджер",
  STOREKEEPER: "Комірник",
};

interface FormState {
  full_name: string;
  email: string;
  password: string;
  role: Role;
}

const emptyForm: FormState = { full_name: "", email: "", password: "", role: "STOREKEEPER" };

export default function Users() {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<Role | "">("");
  const [showInactive, setShowInactive] = useState(false);

  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function loadUsers() {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchUsers();
      setUsers(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Не вдалося завантажити користувачів"));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  const inactiveCount = useMemo(() => users.filter((u) => !u.is_active).length, [users]);

  const displayedUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter((u) => {
      if (!showInactive && !u.is_active) return false;
      if (roleFilter && u.role !== roleFilter) return false;
      if (query && !u.full_name.toLowerCase().includes(query) && !u.email.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });
  }, [users, search, roleFilter, showInactive]);

  function openCreateModal() {
    setEditingUser(null);
    setForm(emptyForm);
    setFormError(null);
    setIsModalOpen(true);
  }

  function openEditModal(user: AppUser) {
    setEditingUser(user);
    setForm({ full_name: user.full_name, email: user.email, password: "", role: user.role });
    setFormError(null);
    setIsModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (editingUser && !window.confirm(`Зберегти зміни в користувачі "${form.full_name}"?`)) {
      return;
    }

    setFormError(null);
    setIsSubmitting(true);
    try {
      if (editingUser) {
        await updateUser(editingUser.id, {
          full_name: form.full_name,
          email: form.email,
          role: form.role,
          ...(form.password ? { password: form.password } : {}),
        });
      } else {
        await createUser(form);
      }
      setIsModalOpen(false);
      await loadUsers();
    } catch (err) {
      setFormError(extractErrorMessage(err, "Не вдалося зберегти користувача"));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function toggleActive(user: AppUser) {
    if (user.is_active && !window.confirm(`Деактивувати користувача "${user.full_name}"?`)) {
      return;
    }

    try {
      await updateUser(user.id, { is_active: !user.is_active });
      await loadUsers();
    } catch (err) {
      setError(extractErrorMessage(err, "Не вдалося змінити статус користувача"));
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-900">Користувачі</h1>
        <button
          onClick={openCreateModal}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
        >
          Додати користувача
        </button>
      </div>

      <div className="mb-4 flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Пошук за іменем або email..."
          className="w-64 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as Role | "")}
          className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
        >
          <option value="">Усі ролі</option>
          {Object.entries(roleLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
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
            {showInactive ? "Приховати деактивованих" : `Показати деактивованих (${inactiveCount})`}
          </button>
        )}
      </div>

      {error && <p className="mb-4 text-sm text-status-danger">{error}</p>}

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs font-medium uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Ім'я</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Роль</th>
              <th className="px-4 py-3">Статус</th>
              <th className="px-4 py-3 text-right">Дії</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {isLoading && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-gray-400">
                  Завантаження...
                </td>
              </tr>
            )}
            {!isLoading && displayedUsers.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-gray-400">
                  Користувачів не знайдено
                </td>
              </tr>
            )}
            {displayedUsers.map((user) => (
              <tr key={user.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 text-gray-900">{user.full_name}</td>
                <td className="px-4 py-3 text-gray-600">{user.email}</td>
                <td className="px-4 py-3 text-gray-600">{roleLabels[user.role]}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      user.is_active ? "bg-green-50 text-status-ok" : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {user.is_active ? "Активний" : "Деактивований"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => openEditModal(user)}
                    className="mr-3 text-sm font-medium text-accent hover:text-accent-hover"
                  >
                    Редагувати
                  </button>
                  <button
                    onClick={() => toggleActive(user)}
                    className="text-sm font-medium text-gray-500 hover:text-gray-700"
                  >
                    {user.is_active ? "Деактивувати" : "Активувати"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <Modal title={editingUser ? "Редагувати користувача" : "Новий користувач"} onClose={() => setIsModalOpen(false)}>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Ім'я</label>
              <input
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Email</label>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Пароль {editingUser && <span className="text-gray-400">(залиште порожнім, щоб не змінювати)</span>}
              </label>
              <input
                type="password"
                required={!editingUser}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Роль</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              >
                {Object.entries(roleLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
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
