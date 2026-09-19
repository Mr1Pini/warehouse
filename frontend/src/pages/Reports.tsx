import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { downloadFile } from "../api/download";
import { extractErrorMessage } from "../api/errors";
import { fetchUsers } from "../api/users";
import { useAuth } from "../context/AuthContext";
import type { AppUser } from "../api/types";

function ReportCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
      <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
      <p className="mt-1 text-xs text-gray-500">{description}</p>
      <div className="mt-4 flex flex-wrap items-end gap-3">{children}</div>
    </section>
  );
}

// Невеликий combobox: пошук по імені/email серед уже завантажених користувачів
// (список ADMIN-only й зазвичай малий, тому фільтрація клієнтська).
function UserPicker({
  users,
  value,
  onChange,
}: {
  users: AppUser[];
  value: AppUser | null;
  onChange: (user: AppUser | null) => void;
}) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const matches = users
    .filter((user) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return user.full_name.toLowerCase().includes(q) || user.email.toLowerCase().includes(q);
    })
    .slice(0, 8);

  if (value) {
    return (
      <div>
        <label className="mb-1 block text-xs font-medium text-gray-500">Користувач</label>
        <div className="flex w-64 items-center justify-between rounded-md border border-gray-300 bg-gray-50 px-3 py-2 text-sm">
          <span className="truncate text-gray-900">{value.full_name}</span>
          <button
            type="button"
            onClick={() => {
              onChange(null);
              setQuery("");
            }}
            className="ml-2 shrink-0 text-gray-400 hover:text-gray-600"
            aria-label="Скинути вибір"
          >
            ✕
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative" ref={containerRef}>
      <label className="mb-1 block text-xs font-medium text-gray-500">Користувач</label>
      <input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        placeholder="Пошук за іменем або email..."
        className="w-64 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
      />

      {isOpen && (
        <div className="absolute z-20 mt-1 w-64 overflow-hidden rounded-md border border-gray-200 bg-white shadow-lg">
          {matches.length === 0 ? (
            <p className="px-3 py-2 text-sm text-gray-400">Нікого не знайдено</p>
          ) : (
            <ul className="max-h-56 overflow-y-auto">
              {matches.map((user) => (
                <li key={user.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(user);
                      setIsOpen(false);
                    }}
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-gray-50"
                  >
                    <span className="block text-gray-900">{user.full_name}</span>
                    <span className="block text-xs text-gray-500">{user.email}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default function Reports() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [users, setUsers] = useState<AppUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<AppUser | null>(null);
  const [personnelFrom, setPersonnelFrom] = useState("");
  const [personnelTo, setPersonnelTo] = useState("");

  useEffect(() => {
    if (!isAdmin) return;
    fetchUsers().then(setUsers).catch(() => {});
  }, [isAdmin]);

  async function run(key: string, action: () => Promise<void>) {
    setBusy(key);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(extractErrorMessage(err, "Не вдалося сформувати звіт"));
    } finally {
      setBusy(null);
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div>
      <h1 className="mb-4 text-xl font-semibold text-gray-900">Звіти</h1>

      {error && <p className="mb-4 text-sm text-status-danger">{error}</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <ReportCard
          title="Дефіцитні товари"
          description="Поточні позиції із залишком на рівні порогу або нижче. Формується напряму зі складських залишків."
        >
          <button
            onClick={() =>
              run("deficit-pdf", () =>
                downloadFile("/reports/deficit/export", { format: "pdf" }, `deficit-${today}.pdf`),
              )
            }
            disabled={busy !== null}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60"
          >
            {busy === "deficit-pdf" ? "Формування..." : "Завантажити PDF"}
          </button>

          <button
            onClick={() =>
              run("deficit-excel", () =>
                downloadFile("/reports/deficit/export", { format: "excel" }, `deficit-${today}.xlsx`),
              )
            }
            disabled={busy !== null}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
          >
            {busy === "deficit-excel" ? "Формування..." : "Завантажити Excel"}
          </button>
        </ReportCard>

        <ReportCard
          title="Активні товари"
          description="Повний перелік активних позицій каталогу з цінами, залишками та станом."
        >
          <button
            onClick={() =>
              run("products-pdf", () =>
                downloadFile("/reports/products/export", { format: "pdf" }, `products-${today}.pdf`),
              )
            }
            disabled={busy !== null}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60"
          >
            {busy === "products-pdf" ? "Формування..." : "Завантажити PDF"}
          </button>

          <button
            onClick={() =>
              run("products-excel", () =>
                downloadFile("/reports/products/export", { format: "excel" }, `products-${today}.xlsx`),
              )
            }
            disabled={busy !== null}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
          >
            {busy === "products-excel" ? "Формування..." : "Завантажити Excel"}
          </button>
        </ReportCard>

        <ReportCard
          title="Товарообіг за період"
          description="Зведення, топ товарів і розбивка по днях. Якщо період не вказано — останні 30 днів."
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-500">Від</label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-500">До</label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>

          <button
            onClick={() =>
              run("turnover", () =>
                downloadFile(
                  "/reports/turnover/export",
                  { format: "excel", ...(from ? { from } : {}), ...(to ? { to } : {}) },
                  `turnover-${today}.xlsx`,
                ),
              )
            }
            disabled={busy !== null}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60"
          >
            {busy === "turnover" ? "Формування..." : "Завантажити Excel"}
          </button>
        </ReportCard>

        {isAdmin && (
          <ReportCard
            title="Звіт по персоналу"
            description="Усі накладні обраного користувача за період — дата, тип, контрагент, сума."
          >
            <UserPicker users={users} value={selectedUser} onChange={setSelectedUser} />

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">Від</label>
              <input
                type="date"
                value={personnelFrom}
                onChange={(e) => setPersonnelFrom(e.target.value)}
                className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">До</label>
              <input
                type="date"
                value={personnelTo}
                onChange={(e) => setPersonnelTo(e.target.value)}
                className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            <button
              onClick={() =>
                selectedUser &&
                run("personnel", () =>
                  downloadFile(
                    "/reports/personnel/export",
                    {
                      format: "excel",
                      user_id: selectedUser.id,
                      ...(personnelFrom ? { from: personnelFrom } : {}),
                      ...(personnelTo ? { to: personnelTo } : {}),
                    },
                    `personnel-${today}.xlsx`,
                  ),
                )
              }
              disabled={busy !== null || !selectedUser}
              className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60"
            >
              {busy === "personnel" ? "Формування..." : "Завантажити Excel"}
            </button>
          </ReportCard>
        )}
      </div>

      <p className="mt-4 text-xs text-gray-500">
        Окрему накладну можна вивантажити на її сторінці в розділі «Операції».
      </p>
    </div>
  );
}
