import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { EmptyState } from "./empty-state";

export type ColumnAlign = "left" | "center" | "right";

export interface Column<T> {
  /** Row property to read when `render` is not supplied. */
  key: string;
  header: ReactNode;
  render?: (row: T) => ReactNode;
  align?: ColumnAlign;
  /** Render with JetBrains Mono + tabular figures (units, averages, currency). */
  numeric?: boolean;
  className?: string;
  headerClassName?: string;
  /** Hide this column in the mobile stacked-card rendering. */
  mobileHidden?: boolean;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T) => string | number;
  /** Screen-reader description of the table (`<caption class="sr-only">`). */
  caption: string;
  striped?: boolean;
  hoverable?: boolean;
  emptyMessage?: string;
  emptyState?: ReactNode;
  className?: string;
}

const ALIGN_CLASSES: Record<ColumnAlign, string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

function readValue<T>(row: T, key: string): ReactNode {
  const value = (row as Record<string, unknown>)[key];
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string" || typeof value === "number") return value;
  return String(value);
}

function renderCell<T>(row: T, column: Column<T>): ReactNode {
  return column.render ? column.render(row) : readValue(row, column.key);
}

/**
 * Academic data table (grades, transcript, curriculum, attendance, SOA).
 *
 * Desktop renders a semantic `<table>`; below `md` the same rows are rendered
 * as stacked label/value cards so nothing overflows at 390px.
 */
export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  caption,
  striped = false,
  hoverable = true,
  emptyMessage = "Nothing to display yet.",
  emptyState,
  className,
}: DataTableProps<T>) {
  if (data.length === 0) {
    return (
      <div className={className} data-testid="data-table-empty">
        {emptyState ?? <EmptyState title="No records" description={emptyMessage} />}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest",
        className
      )}
    >
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-body-md">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-outline-variant bg-surface-container-low">
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cn(
                    "px-space-sm py-2.5 text-label-sm font-medium tracking-wider text-secondary uppercase",
                    ALIGN_CLASSES[column.align ?? "left"],
                    column.headerClassName
                  )}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, index) => (
              <tr
                key={keyExtractor(row)}
                className={cn(
                  "border-b border-outline-variant last:border-b-0",
                  striped && index % 2 === 1 && "bg-surface-container-low/60",
                  hoverable && "transition-colors hover:bg-surface-container-low"
                )}
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      "px-space-sm py-2.5 align-middle text-on-surface",
                      ALIGN_CLASSES[column.align ?? "left"],
                      column.numeric && "font-mono text-data-tabular font-tabular",
                      column.className
                    )}
                  >
                    {renderCell(row, column)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-outline-variant md:hidden">
        {data.map((row) => (
          <li key={keyExtractor(row)} className="p-space-sm">
            <dl className="flex flex-col gap-1.5">
              {columns
                .filter((column) => !column.mobileHidden)
                .map((column) => (
                  <div
                    key={column.key}
                    className="flex items-start justify-between gap-space-sm"
                  >
                    <dt className="text-label-sm tracking-wide text-secondary uppercase">
                      {column.header}
                    </dt>
                    <dd
                      className={cn(
                        "min-w-0 text-right text-body-md text-on-surface",
                        column.numeric && "font-mono text-data-tabular font-tabular"
                      )}
                    >
                      {renderCell(row, column)}
                    </dd>
                  </div>
                ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
