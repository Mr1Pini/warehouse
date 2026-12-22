export type ColumnKind = "text" | "code" | "quantity" | "money" | "count";

export interface ReportColumn {
  label: string;
  kind?: ColumnKind;
  width?: number;
}

export type ReportCell = string | number | null;

export type RowTone = "danger" | "warning";

export interface ReportRow {
  cells: ReportCell[];
  tone?: RowTone;
}

export interface ReportTable {
  title?: string;
  columns: ReportColumn[];
  rows: ReportRow[];
  total?: { label: string; value: number };
  empty: string;
}

export interface ReportMeta {
  label: string;
  value: string | number;
}

export interface ReportDocument {
  title: string;
  subtitle: string;
  badge?: string;
  meta: ReportMeta[];
  tables: ReportTable[];
  signatures?: string[];
  footnote?: string;
}

export const BRAND = "Tiger Tea Inventory";
