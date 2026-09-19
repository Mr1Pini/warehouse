import { useState } from "react";
import { downloadFile } from "../api/download";
import { extractErrorMessage } from "../api/errors";

function ReportCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4">
      <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
      <p className="mt-1 text-xs text-gray-500">{description}</p>
      <div className="mt-4 flex flex-wrap items-end gap-3">{children}</div>
    </section>
  );
}

export default function Reports() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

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
      </div>

      <p className="mt-4 text-xs text-gray-500">
        Окрему накладну можна вивантажити на її сторінці в розділі «Операції».
      </p>
    </div>
  );
}
