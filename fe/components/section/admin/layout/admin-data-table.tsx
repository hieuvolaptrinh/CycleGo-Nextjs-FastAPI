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
  subToolbar?: ReactNode;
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
  subToolbar,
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
    <div className="min-w-0 overflow-hidden rounded-[10px] border border-border/75 bg-bg shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      {(toolbar || (showColumnToggle && hideableColumns.length > 0)) ? (
        <div className="flex flex-col items-stretch justify-between gap-3 border-b border-border/70 px-4 py-3 sm:flex-row sm:items-start">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">{toolbar}</div>
          {showColumnToggle && hideableColumns.length > 0 ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[8px] border border-border/80 bg-bg px-3 text-[12.5px] font-normal text-fg transition-colors hover:border-navy-200 hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
              >
                <Columns3 aria-hidden className="size-3.5 text-fg-muted" />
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

      {subToolbar ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/70 bg-bg-subtle/35 px-4 py-2.5">
          {subToolbar}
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
        <div role="region" aria-label={ariaLabel} tabIndex={0} className={cn("overflow-auto focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-600", maxHeightClassName)}>
          <table
            aria-label={ariaLabel}
            aria-busy={loading || undefined}
            className={cn(
              "w-full border-collapse text-left text-body-sm transition-opacity",
              loading && "opacity-65",
            )}
          >
            <thead className="sticky top-0 z-10 border-b border-border/70 bg-bg-subtle/55 text-[12px] text-fg-muted">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id} className="h-10">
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
                          "px-3 py-2.5 font-medium whitespace-nowrap select-none",
                          meta?.headerClassName,
                        )}
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="inline-flex items-center gap-1.5 rounded-sm font-medium text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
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
            <tbody className="divide-y divide-border/60">
              {table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className={cn(
                    "group min-h-11 transition-colors hover:bg-navy-50/35",
                    rowClassName?.(row.original),
                  )}
                >
                  {row.getVisibleCells().map((cell) => {
                    const meta = cell.column.columnDef.meta as
                      | { cellClassName?: string }
                      | undefined;
                    return (
                      <td key={cell.id} className={cn("px-3 py-2.5 align-middle", meta?.cellClassName)}>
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
