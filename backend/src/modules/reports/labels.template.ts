import { ean13Svg } from "../../lib/ean13";
import { BRAND } from "./report-document";
import { escapeHtml } from "./reports.templates";

export interface Label {
  name: string;
  sku: string;
  barcode: string;
}

const LABEL_STYLES = `
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Helvetica Neue", Arial, sans-serif; color: #0f2a21; }
  .sheet { display: grid; grid-template-columns: repeat(3, 70mm); grid-auto-rows: 37mm; }
  .label { padding: 3mm 4mm; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; border: 0.2mm dashed #c3d6cc; break-inside: avoid; }
  .name { font-size: 10pt; font-weight: 600; line-height: 1.2; max-height: 2.4em; overflow: hidden; }
  .meta { font-size: 7pt; color: #4c6558; display: flex; justify-content: space-between; }
  .code { display: flex; flex-direction: column; align-items: center; color: #000; }
  .code svg { width: 46mm; height: 13mm; }
  .digits { font-family: "SFMono-Regular", Menlo, monospace; font-size: 8pt; letter-spacing: 0.12em; }
`;

function labelHtml(label: Label): string {
  return `<div class="label">
    <div class="name">${escapeHtml(label.name)}</div>
    <div class="code">${ean13Svg(label.barcode)}<span class="digits">${label.barcode}</span></div>
    <div class="meta"><span>${escapeHtml(label.sku)}</span><span>${escapeHtml(BRAND)}</span></div>
  </div>`;
}

export function labelsHtml(labels: Label[]): string {
  return `<!DOCTYPE html><html lang="uk"><head><meta charset="utf-8"><title>Етикетки</title><style>${LABEL_STYLES}</style></head>
<body><div class="sheet">${labels.map(labelHtml).join("")}</div></body></html>`;
}
