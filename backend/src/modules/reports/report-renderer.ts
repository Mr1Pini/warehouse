import ExcelJS from "exceljs";
import { ExportFormat } from "../../lib/http";
import { BRAND, ReportDocument, ReportTable } from "./report-document";
import { Label, labelsHtml } from "./labels.template";
import { htmlToPdf } from "./pdf-browser";
import { documentHtml, formatDateTime } from "./reports.templates";

const ACCENT = "FF0F766E";
const HEADER_TEXT = "FFFFFFFF";
const DANGER = "FFB91C1C";
const WARNING = "FFB45309";
const MONEY_FORMAT = "#,##0.00";
const QUANTITY_FORMAT = "#,##0.###";
const MAX_SHEET_NAME = 31;

const DOCUMENT_MARGIN = { top: "12mm", bottom: "12mm", left: "10mm", right: "10mm" };
const LABEL_SHEET_MARGIN = { top: "0", bottom: "0", left: "0", right: "0" };

function renderPdf(document: ReportDocument): Promise<Buffer> {
  return htmlToPdf(documentHtml(document), DOCUMENT_MARGIN);
}

export function renderLabels(labels: Label[]): Promise<Buffer> {
  return htmlToPdf(labelsHtml(labels), LABEL_SHEET_MARGIN);
}

function sheetName(value: string): string {
  return value.replace(/[\\/*?:[\]]/g, " ").slice(0, MAX_SHEET_NAME);
}

function writeTable(sheet: ExcelJS.Worksheet, table: ReportTable) {
  const header = sheet.addRow(table.columns.map((column) => column.label));
  header.font = { bold: true, color: { argb: HEADER_TEXT } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ACCENT } };
  header.alignment = { vertical: "middle", wrapText: true };
  header.height = 24;

  if (table.rows.length === 0) {
    sheet.addRow([table.empty]).font = { italic: true };
  }

  for (const reportRow of table.rows) {
    const row = sheet.addRow(reportRow.cells.map((cell) => cell ?? "-"));
    if (reportRow.tone) {
      row.font = { color: { argb: reportRow.tone === "danger" ? DANGER : WARNING } };
    }
  }

  if (table.total) {
    const cells: (string | number)[] = Array(table.columns.length).fill("");
    cells[table.columns.length - 2] = table.total.label;
    cells[table.columns.length - 1] = table.total.value;
    sheet.addRow(cells).font = { bold: true };
  }

  table.columns.forEach((column, index) => {
    const sheetColumn = sheet.getColumn(index + 1);
    sheetColumn.width = Math.max(sheetColumn.width ?? 0, column.width ?? (column.kind === "text" || !column.kind ? 28 : 14));
    if (column.kind === "money") {
      sheetColumn.numFmt = MONEY_FORMAT;
    }
    if (column.kind === "quantity") {
      sheetColumn.numFmt = QUANTITY_FORMAT;
    }
  });
}

function writeHeading(sheet: ExcelJS.Worksheet, document: ReportDocument) {
  sheet.addRow([document.title]).font = { bold: true, size: 14 };
  sheet.addRow([document.subtitle]).font = { color: { argb: "FF4C6558" } };
  for (const item of document.meta) {
    sheet.addRow([item.label, item.value]);
  }
  sheet.addRow([`Сформовано ${formatDateTime(new Date())}`]).font = { italic: true, size: 9 };
  sheet.addRow([]);
}

async function renderExcel(document: ReportDocument): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = BRAND;
  workbook.created = new Date();

  const [firstTable, ...otherTables] = document.tables;
  const first = workbook.addWorksheet(sheetName(otherTables.length ? "Зведення" : document.title));
  writeHeading(first, document);

  if (otherTables.length === 0 && firstTable) {
    writeTable(first, firstTable);
  } else {
    first.getColumn(1).width = 32;
    first.getColumn(2).width = 24;
    for (const table of document.tables) {
      const sheet = workbook.addWorksheet(sheetName(table.title ?? document.title));
      writeTable(sheet, table);
      sheet.views = [{ state: "frozen", ySplit: 1 }];
    }
  }

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export function renderDocument(document: ReportDocument, format: ExportFormat): Promise<Buffer> {
  return format === "pdf" ? renderPdf(document) : renderExcel(document);
}
