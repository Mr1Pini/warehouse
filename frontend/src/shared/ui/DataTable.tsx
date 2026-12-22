import { memo } from "react";
import type { ReactNode } from "react";
import { cx } from "../lib/cx";
import { tableHeadCellClassName, tableHeadRowClassName, tableRowClassName, tableScrollClassName } from "./tableClassNames";
import type { RowTone } from "./tableClassNames";

export type RowKey = string | number;

export interface Column<T> {
  key: string;
  header: ReactNode;
  align?: "left" | "right";
  className?: string;
  render: (row: T) => ReactNode;
}

interface DataTableBaseProps<T> {
  columns: Column<T>[];
  rows: T[];
  getRowKey?: (row: T) => RowKey;
  getRowTone?: (row: T) => RowTone | undefined;
  empty: ReactNode;
  caption?: string;
}

export type DataTableProps<T> = DataTableBaseProps<T> & (T extends { id: RowKey } ? unknown : { getRowKey: (row: T) => RowKey });

function rowId(row: unknown): RowKey {
  if (typeof row === "object" && row !== null && "id" in row && (typeof row.id === "string" || typeof row.id === "number")) {
    return row.id;
  }
  throw new Error("DataTable: рядок без id потребує getRowKey");
}

function DataTableInner<T>({ columns, rows, getRowKey = rowId, getRowTone, empty, caption }: DataTableBaseProps<T>) {
  if (rows.length === 0) {
    return <div className="px-4 py-10 text-center text-sm text-ink-500">{empty}</div>;
  }

  return (
    <div className={tableScrollClassName}>
      <table className="w-full min-w-max border-collapse text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className={tableHeadRowClassName}>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={tableHeadCellClassName(column.align)}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={getRowKey(row)} className={tableRowClassName(getRowTone?.(row))}>
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={cx("px-4 py-3 align-middle text-ink-900", column.align === "right" && "text-right tabular-nums", column.className)}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const DataTable = memo(DataTableInner) as <T>(props: DataTableProps<T>) => ReactNode;
