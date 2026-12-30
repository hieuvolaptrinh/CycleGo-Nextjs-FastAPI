"use client";

import { useState, type ReactNode } from "react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Columns3 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StoreSkeleton } from "@/components/storefront";
import { cn } from "@/lib/utils";

export type AdminDataTableProps<TData> = {
  data: TData[];
  columns: ColumnDef<TData, unknown>[];
  ariaLabel: string;
  loading?: boolean;
  loadingRows?: number;
  emptyState?: ReactNode;
  toolbar?: ReactNode;
  footer?: ReactNode;
  showColumnToggle?: boolean;
  initialSorting?: SortingState;
  initialColumnVisibility?: VisibilityState;
  maxHeightClassName?: string;
  getRowId?: (originalRow: TData, index: number) => string;
  rowClassName?: (row: TData) => string | undefined;
};

export function AdminDataTable<TData>({
  data,
  columns,
  ariaLabel,
  loading = false,
  loadingRows = 6,
  emptyState,
  toolbar,
  footer,
  showColumnToggle = false,
  initialSorting = [],
  initialColumnVisibility = {},
  maxHeightClassName = "max-h-[calc(100dvh-20rem)]",
  getRowId,
  rowClassName,
}: AdminDataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(
    initialColumnVisibility,
  );

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnVisibility },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId,
  });

  const hideableColumns = table
    .getAllColumns()
    .filter((col) => col.getCanHide() && typeof col.columnDef.header === "string");

  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-bg shadow-2xs">
      {(toolbar || (showColumnToggle && hideableColumns.length > 0)) ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">{toolbar}</div>
          {showColumnToggle && hideableColumns.length > 0 ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-bg-subtle px-3 text-caption font-medium text-fg transition-colors hover:border-brand-400 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
              >
                <Columns3 aria-hidden className="size-4" />
                <span>Cột hiển thị</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-44">
                {hideableColumns.map((column) => (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    checked={column.getIsVisible()}
                    onCheckedChange={(checked) => column.toggleVisibility(Boolean(checked))}
                  >
                    {String(column.columnDef.header)}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      ) : null}

      {loading && data.length === 0 ? (
        <div role="status" aria-live="polite" className="space-y-3 p-4">
          <span className="sr-only">Đang tải dữ liệu bảng…</span>
          {Array.from({ length: loadingRows }, (_, idx) => (
            <StoreSkeleton key={idx} className="h-11 w-full rounded-lg" />
          ))}
        </div>
      ) : data.length === 0 && emptyState ? (
        <div>{emptyState}</div>
      ) : (
        <div className={cn("overflow-auto", maxHeightClassName)}>
          <table
            aria-label={ariaLabel}
            aria-busy={loading || undefined}
            className={cn(
              "w-full border-collapse text-left text-body-sm transition-opacity",
              loading && "opacity-65",
            )}
          >
            <thead className="sticky top-0 z-10 border-b border-border bg-bg-subtle/95 text-caption text-fg-muted backdrop-blur-xs">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id} className="h-11">
                  {headerGroup.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    const sorted = header.column.getIsSorted();
                    const meta = header.column.columnDef.meta as
                      | { headerClassName?: string }
                      | undefined;
                    return (
                      <th
                        key={header.id}
                        scope="col"
                        className={cn(
                          "px-4 py-2.5 font-semibold whitespace-nowrap select-none",
                          meta?.headerClassName,
                        )}
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="inline-flex items-center gap-1.5 rounded-sm font-semibold text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {sorted === "asc" ? (
                              <ArrowUp aria-hidden className="size-3.5 text-brand-600" />
                            ) : sorted === "desc" ? (
                              <ArrowDown aria-hidden className="size-3.5 text-brand-600" />
                            ) : (
                              <ArrowUpDown aria-hidden className="size-3.5 opacity-50" />
                            )}
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-border">
              {table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className={cn(
                    "min-h-12 transition-colors hover:bg-bg-subtle/70",
                    rowClassName?.(row.original),
                  )}
                >
                  {row.getVisibleCells().map((cell) => {
                    const meta = cell.column.columnDef.meta as
                      | { cellClassName?: string }
                      | undefined;
                    return (
                      <td key={cell.id} className={cn("px-4 py-2.5 align-middle", meta?.cellClassName)}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {footer}
    </div>
  );
}
