import { BUSINESS_TIME_ZONE } from "../../lib/dates";
import { formatAmount } from "../../lib/quantities";
import { BRAND, ColumnKind, ReportCell, ReportDocument, ReportTable } from "./report-document";

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const LOCALE = "uk-UA";

const moneyFormatter = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateFormatter = new Intl.DateTimeFormat(LOCALE, { timeZone: BUSINESS_TIME_ZONE });
const dateTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: BUSINESS_TIME_ZONE,
});

export function formatMoney(value: number): string {
  return moneyFormatter.format(value);
}

export function formatDateTime(value: Date | string): string {
  return dateTimeFormatter.format(new Date(value));
}

export function formatDate(value: Date | string): string {
  return dateFormatter.format(new Date(value));
}

const NUMERIC_KINDS: ColumnKind[] = ["quantity", "money", "count"];

function formatCell(value: ReportCell, kind: ColumnKind = "text"): string {
  if (value === null || value === "") {
    return "-";
  }
  if (typeof value === "number") {
    if (kind === "money") {
      return formatMoney(value);
    }
    return formatAmount(value);
  }
  return value;
}

function tableHtml(table: ReportTable): string {
  const header = table.columns
    .map((column) => `<th${NUMERIC_KINDS.includes(column.kind ?? "text") ? ' class="num"' : ""}>${escapeHtml(column.label)}</th>`)
    .join("");

  const body =
    table.rows.length === 0
      ? `<tr><td colspan="${table.columns.length}" class="empty">${escapeHtml(table.empty)}</td></tr>`
      : table.rows
          .map((row) => {
            const cells = row.cells
              .map((cell, index) => {
                const kind = table.columns[index]?.kind ?? "text";
                const classes = [
                  NUMERIC_KINDS.includes(kind) ? "num" : "",
                  kind === "code" ? "code" : "",
                ].filter(Boolean);
                return `<td${classes.length ? ` class="${classes.join(" ")}"` : ""}>${escapeHtml(formatCell(cell, kind))}</td>`;
              })
              .join("");
            return `<tr${row.tone ? ` class="${row.tone}"` : ""}>${cells}</tr>`;
          })
          .join("");

  const footer = table.total
    ? `<tfoot><tr><td colspan="${table.columns.length - 1}" class="num">${escapeHtml(table.total.label)}</td><td class="num">${formatMoney(table.total.value)}</td></tr></tfoot>`
    : "";

  return `${table.title ? `<h2>${escapeHtml(table.title)}</h2>` : ""}<table><thead><tr>${header}</tr></thead><tbody>${body}</tbody>${footer}</table>`;
}

const STYLES = `
  * { box-sizing: border-box; }
  body { margin: 0; padding: 32px; font-family: "Inter", "Segoe UI", "Helvetica Neue", Arial, sans-serif; font-size: 12px; color: #0F2A21; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  header { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; padding-bottom: 16px; margin-bottom: 24px; border-bottom: 2px solid #0F766E; }
  h1 { font-size: 20px; font-weight: 700; margin: 0 0 4px; }
  h2 { font-size: 14px; font-weight: 600; margin: 24px 0 8px; }
  .subtitle { font-size: 12px; color: #4C6558; margin: 0; }
  .brand { font-size: 14px; font-weight: 700; color: #0F766E; text-align: right; }
  .badge { display: inline-block; margin-top: 8px; padding: 4px 12px; border-radius: 999px; font-size: 11px; font-weight: 600; background: #E6F4F1; color: #0F766E; }
  dl { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px 24px; margin: 0 0 24px; padding: 16px; border: 1px solid #DCEAE3; border-radius: 8px; background: #F7FAF8; }
  dt { font-size: 10px; text-transform: uppercase; letter-spacing: .04em; color: #4C6558; margin: 0 0 2px; }
  dd { margin: 0; font-weight: 500; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: .04em; color: #4C6558; font-weight: 600; padding: 8px; border-bottom: 1px solid #DCEAE3; background: #EEF4F0; }
  td { padding: 8px; border-bottom: 1px solid #EEF4F0; vertical-align: top; }
  tfoot td { font-weight: 700; border-top: 1px solid #DCEAE3; border-bottom: none; }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .code { font-family: "SF Mono", Consolas, monospace; font-size: 11px; color: #4C6558; }
  tr.danger td { color: #B91C1C; }
  tr.warning td { color: #B45309; }
  .empty { text-align: center; padding: 24px; color: #4C6558; }
  .signatures { display: grid; grid-template-columns: repeat(2, 1fr); gap: 32px; margin-top: 48px; }
  .signature { border-top: 1px solid #0F2A21; padding-top: 4px; font-size: 10px; color: #4C6558; }
  footer { margin-top: 32px; font-size: 10px; color: #93AC9E; }
`;

export function documentHtml(document: ReportDocument): string {
  const meta = document.meta.length
    ? `<dl>${document.meta
        .map((item) => `<div><dt>${escapeHtml(item.label)}</dt><dd>${escapeHtml(item.value)}</dd></div>`)
        .join("")}</dl>`
    : "";

  const signatures = document.signatures?.length
    ? `<div class="signatures">${document.signatures
        .map((label) => `<div class="signature">${escapeHtml(label)}</div>`)
        .join("")}</div>`
    : "";

  return `<!doctype html>
<html lang="uk">
<head>
<meta charset="utf-8">
<title>${escapeHtml(document.title)}</title>
<style>${STYLES}</style>
</head>
<body>
<header>
  <div>
    <h1>${escapeHtml(document.title)}</h1>
    <p class="subtitle">${escapeHtml(document.subtitle)}</p>
  </div>
  <div>
    <div class="brand">${BRAND}</div>
    ${document.badge ? `<span class="badge">${escapeHtml(document.badge)}</span>` : ""}
  </div>
</header>
${meta}
${document.tables.map(tableHtml).join("")}
${signatures}
<footer>${escapeHtml(document.footnote ?? "")} Сформовано ${escapeHtml(formatDateTime(new Date()))}</footer>
</body>
</html>`;
}
