import type { ReactNode } from "react";

export type DataTableColumn<Row> = {
  header: string;
  cell: (row: Row) => ReactNode;
};

export function DataTable<Row>({
  label,
  columns,
  rows,
  rowKey,
}: {
  label: string;
  columns: readonly DataTableColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[length:var(--text-body)]">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.header}
                scope="col"
                className="border-b border-[var(--hairline-strong)] bg-[var(--glass-table-head)] px-3 py-[9px] text-left text-[length:var(--text-label)] font-bold tracking-[0.08em] whitespace-nowrap text-ink-slate uppercase first:pl-[18px]"
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="last:[&>td]:border-b-0">
              {columns.map((column) => (
                <td
                  key={column.header}
                  className="border-b border-[var(--hairline-row)] px-3 py-2.5 align-middle first:pl-[18px] first:whitespace-nowrap"
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
