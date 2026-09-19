import { TransactionType } from "@prisma/client";

export const typeLabels: Record<TransactionType, string> = {
  INCOMING: "Прихід",
  OUTGOING: "Продаж",
  WRITE_OFF: "Списання",
  ADJUSTMENT: "Коригування",
};

// Дані потрапляють у розмітку — екрануємо все, що ввів користувач
function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function money(value: number): string {
  return value.toLocaleString("uk-UA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatDateTime(value: Date | string): string {
  return new Date(value).toLocaleString("uk-UA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Той самий візуальний підхід, що й у застосунку (розділ 8): Inter, акцент indigo-600,
// тонкі розділювачі рядків, табличне вирівнювання чисел.
function layout(title: string, body: string): string {
  return `<!doctype html>
<html lang="uk">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 32px 36px;
    font-family: Inter, ui-sans-serif, system-ui, "Segoe UI", sans-serif;
    font-size: 12px;
    color: #111827;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .doc-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; }
  .doc-title { font-size: 20px; font-weight: 600; margin: 0 0 4px; }
  .doc-subtitle { font-size: 12px; color: #6B7280; margin: 0; }
  .brand { font-size: 13px; font-weight: 600; color: #4F46E5; }
  .badge {
    display: inline-block; padding: 3px 10px; border-radius: 999px;
    font-size: 11px; font-weight: 600; background: #EEF2FF; color: #4F46E5;
  }
  .meta { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 24px;
          padding: 14px 16px; border: 1px solid #E5E7EB; border-radius: 8px; background: #F9FAFB; }
  .meta dt { font-size: 10px; text-transform: uppercase; letter-spacing: .03em; color: #6B7280; margin: 0 0 3px; }
  .meta dd { font-size: 12px; margin: 0; color: #111827; }
  table { width: 100%; border-collapse: collapse; }
  thead th {
    text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: .03em;
    color: #6B7280; font-weight: 600; padding: 8px 10px; border-bottom: 1px solid #E5E7EB; background: #F9FAFB;
  }
  tbody td { padding: 8px 10px; border-bottom: 1px solid #F3F4F6; }
  tbody tr:last-child td { border-bottom: 1px solid #E5E7EB; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .sku { font-family: ui-monospace, Consolas, monospace; font-size: 11px; color: #6B7280; }
  tfoot td { padding: 10px; font-weight: 600; }
  .danger { color: #DC2626; font-weight: 600; }
  .warning { color: #D97706; font-weight: 600; }
  .muted { color: #6B7280; }
  .footnote { margin-top: 24px; font-size: 10px; color: #9CA3AF; }
</style>
</head>
<body>
${body}
</body>
</html>`;
}

interface InvoiceItem {
  product: { sku: string; name: string; category: string };
  ordered_quantity: number | null;
  quantity: number;
  price: number;
  total: number;
}

interface InvoiceData {
  id: string;
  type: TransactionType;
  created_at: Date | string;
  client_name: string | null;
  reason: string | null;
  user: { full_name: string };
  supplier: { name: string } | null;
  items: InvoiceItem[];
  total_amount: number;
  inventory_check?: { expected_qty: number; actual_qty: number; difference: number } | null;
}

export function invoiceHtml(transaction: InvoiceData): string {
  const showOrdered = transaction.type === TransactionType.INCOMING;

  const counterparty = transaction.supplier
    ? { label: "Постачальник", value: transaction.supplier.name }
    : transaction.client_name
      ? { label: "Клієнт", value: transaction.client_name }
      : { label: "Причина", value: transaction.reason ?? "—" };

  const rows = transaction.items
    .map((item) => {
      const short = item.ordered_quantity !== null && item.quantity < item.ordered_quantity;
      return `<tr>
        <td><span class="sku">${escapeHtml(item.product.sku)}</span></td>
        <td>${escapeHtml(item.product.name)}</td>
        <td class="muted">${escapeHtml(item.product.category)}</td>
        ${showOrdered ? `<td class="num">${item.ordered_quantity ?? "—"}</td>` : ""}
        <td class="num${short ? " warning" : ""}">${item.quantity}${short ? " (недопоставка)" : ""}</td>
        <td class="num">${money(item.price)}</td>
        <td class="num">${money(item.total)}</td>
      </tr>`;
    })
    .join("");

  const columnCount = showOrdered ? 7 : 6;

  const body = `
<div class="doc-header">
  <div>
    <h1 class="doc-title">Накладна № ${escapeHtml(transaction.id.slice(0, 8).toUpperCase())}</h1>
    <p class="doc-subtitle">${escapeHtml(formatDateTime(transaction.created_at))}</p>
  </div>
  <div style="text-align:right">
    <div class="brand">Warehouse Management System</div>
    <div style="margin-top:6px"><span class="badge">${escapeHtml(typeLabels[transaction.type])}</span></div>
  </div>
</div>

<dl class="meta">
  <div><dt>Тип операції</dt><dd>${escapeHtml(typeLabels[transaction.type])}</dd></div>
  <div><dt>${escapeHtml(counterparty.label)}</dt><dd>${escapeHtml(counterparty.value)}</dd></div>
  <div><dt>Оформив</dt><dd>${escapeHtml(transaction.user.full_name)}</dd></div>
  ${
    transaction.inventory_check
      ? `<div><dt>Очікувалось</dt><dd>${transaction.inventory_check.expected_qty}</dd></div>
  <div><dt>Фактично</dt><dd>${transaction.inventory_check.actual_qty}</dd></div>
  <div><dt>Різниця</dt><dd class="${transaction.inventory_check.difference < 0 ? "danger" : "warning"}">${transaction.inventory_check.difference > 0 ? "+" : ""}${transaction.inventory_check.difference}</dd></div>`
      : `<div><dt>Позицій</dt><dd>${transaction.items.length}</dd></div>`
  }
</dl>

<table>
  <thead>
    <tr>
      <th>SKU</th>
      <th>Товар</th>
      <th>Категорія</th>
      ${showOrdered ? '<th class="num">Замовлено</th>' : ""}
      <th class="num">Кількість</th>
      <th class="num">Ціна</th>
      <th class="num">Сума</th>
    </tr>
  </thead>
  <tbody>${rows}</tbody>
  <tfoot>
    <tr>
      <td colspan="${columnCount - 1}" class="num">Разом</td>
      <td class="num">${money(transaction.total_amount)}</td>
    </tr>
  </tfoot>
</table>

<p class="footnote">Документ сформовано автоматично ${escapeHtml(formatDateTime(new Date()))}</p>`;

  return layout(`Накладна ${transaction.id.slice(0, 8)}`, body);
}

export interface DeficitRow {
  sku: string;
  name: string;
  category: string;
  quantity: number;
  min_threshold: number;
  shortfall: number;
  supplier_name: string | null;
}

export function deficitHtml(rows: DeficitRow[]): string {
  const body = `
<div class="doc-header">
  <div>
    <h1 class="doc-title">Дефіцитні товари</h1>
    <p class="doc-subtitle">Позиції із залишком на рівні порогу або нижче · станом на ${escapeHtml(formatDateTime(new Date()))}</p>
  </div>
  <div style="text-align:right">
    <div class="brand">Warehouse Management System</div>
    <div style="margin-top:6px"><span class="badge">Позицій: ${rows.length}</span></div>
  </div>
</div>

<table>
  <thead>
    <tr>
      <th>SKU</th>
      <th>Товар</th>
      <th>Категорія</th>
      <th>Постачальник</th>
      <th class="num">Залишок</th>
      <th class="num">Поріг</th>
      <th class="num">Бракує</th>
    </tr>
  </thead>
  <tbody>
    ${
      rows.length === 0
        ? '<tr><td colspan="7" class="muted" style="text-align:center;padding:24px">Дефіцитних позицій немає</td></tr>'
        : rows
            .map(
              (row) => `<tr>
        <td><span class="sku">${escapeHtml(row.sku)}</span></td>
        <td>${escapeHtml(row.name)}</td>
        <td class="muted">${escapeHtml(row.category)}</td>
        <td class="muted">${escapeHtml(row.supplier_name ?? "—")}</td>
        <td class="num danger">${row.quantity}</td>
        <td class="num">${row.min_threshold}</td>
        <td class="num danger">${row.shortfall}</td>
      </tr>`,
            )
            .join("")
    }
  </tbody>
</table>

<p class="footnote">Звіт формується безпосередньо з поточних залишків товарів, а не з історії сповіщень.</p>`;

  return layout("Дефіцитні товари", body);
}

export interface ActiveProductRow {
  sku: string;
  name: string;
  category: string;
  quantity: number;
  min_threshold: number;
  purchase_price: number;
  selling_price: number;
  supplier_name: string | null;
  status: "ok" | "deficit";
}

export function activeProductsHtml(rows: ActiveProductRow[]): string {
  const body = `
<div class="doc-header">
  <div>
    <h1 class="doc-title">Активні товари</h1>
    <p class="doc-subtitle">Повний перелік активних позицій каталогу · станом на ${escapeHtml(formatDateTime(new Date()))}</p>
  </div>
  <div style="text-align:right">
    <div class="brand">Warehouse Management System</div>
    <div style="margin-top:6px"><span class="badge">Позицій: ${rows.length}</span></div>
  </div>
</div>

<table>
  <thead>
    <tr>
      <th>SKU</th>
      <th>Товар</th>
      <th>Категорія</th>
      <th>Постачальник</th>
      <th class="num">Залишок</th>
      <th class="num">Поріг</th>
      <th class="num">Закупівля</th>
      <th class="num">Продаж</th>
      <th>Стан</th>
    </tr>
  </thead>
  <tbody>
    ${
      rows.length === 0
        ? '<tr><td colspan="9" class="muted" style="text-align:center;padding:24px">Активних товарів немає</td></tr>'
        : rows
            .map(
              (row) => `<tr>
        <td><span class="sku">${escapeHtml(row.sku)}</span></td>
        <td>${escapeHtml(row.name)}</td>
        <td class="muted">${escapeHtml(row.category)}</td>
        <td class="muted">${escapeHtml(row.supplier_name ?? "—")}</td>
        <td class="num${row.status === "deficit" ? " danger" : ""}">${row.quantity}</td>
        <td class="num">${row.min_threshold}</td>
        <td class="num">${money(row.purchase_price)}</td>
        <td class="num">${money(row.selling_price)}</td>
        <td class="${row.status === "deficit" ? "danger" : ""}">${row.status === "deficit" ? "Дефіцит" : "У нормі"}</td>
      </tr>`,
            )
            .join("")
    }
  </tbody>
</table>

<p class="footnote">Звіт містить усі активні (не деактивовані) товари каталогу.</p>`;

  return layout("Активні товари", body);
}
