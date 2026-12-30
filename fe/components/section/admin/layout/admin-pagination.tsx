"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { StoreButton } from "@/components/storefront/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@/components/ui/combobox";

type PageSizeItem = { value: string; label: string };

export function pageItems(current: number, total: number): (number | "gap")[] {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const items: (number | "gap")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) items.push("gap");
  for (let page = start; page <= end; page++) items.push(page);
  if (end < total - 1) items.push("gap");
  items.push(total);
  return items;
}

function PageSizeCombobox({
  value,
  options,
  onValueChange,
}: {
  value: number;
  options: number[];
  onValueChange: (size: number) => void;
}) {
  const items: PageSizeItem[] = options.map((size) => ({ value: String(size), label: `${size} / trang` }));
  const selected = items.find((item) => item.value === String(value)) ?? items[0];
  return (
    <Combobox
      items={items}
      value={selected}
      itemToStringLabel={(item: PageSizeItem) => item.label}
      isItemEqualToValue={(a: PageSizeItem, b: PageSizeItem) => a.value === b.value}
      onValueChange={(next: PageSizeItem | null) => {
        if (next) onValueChange(Number(next.value));
      }}
    >
      <ComboboxTrigger aria-label="Số dòng mỗi trang" className="w-28">
        <span className="truncate">{selected.label}</span>
      </ComboboxTrigger>
      <ComboboxContent className="min-w-28">
        <ComboboxList>
          {(item: PageSizeItem) => (
            <ComboboxItem key={item.value} value={item}>
              {item.label}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

export function AdminPagination({
  ariaLabel,
  page,
  pageSize,
  total,
  loading,
  sizeOptions,
  onPageChange,
  onPageSizeChange,
}: {
  ariaLabel: string;
  page: number;
  pageSize: number;
  total: number;
  loading: boolean;
  sizeOptions: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  if (total <= 0) return null;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const goTo = (target: number) => {
    if (target >= 1 && target <= pages && target !== page) onPageChange(target);
  };

  return (
    <nav aria-label={ariaLabel} className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-2 text-body-sm">
      <div className="flex flex-wrap items-center gap-3">
        <span className="tabular-nums text-fg-muted">
          Hiển thị {from}–{to} / {total}
        </span>
        <PageSizeCombobox value={pageSize} options={sizeOptions} onValueChange={onPageSizeChange} />
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <StoreButton variant="ghost" size="sm" aria-label="Trang trước" disabled={loading || page <= 1} onClick={() => goTo(page - 1)}>
          <ChevronLeft aria-hidden />
        </StoreButton>
        {pageItems(page, pages).map((item, index) =>
          item === "gap" ? (
            <span key={`gap-${index}`} aria-hidden className="px-1 text-fg-muted">…</span>
          ) : (
            <StoreButton
              key={item}
              variant={item === page ? "secondary" : "ghost"}
              size="sm"
              disabled={loading}
              aria-current={item === page ? "page" : undefined}
              aria-label={`Trang ${item}`}
              className="min-w-9 tabular-nums"
              onClick={() => goTo(item)}
            >
              {item}
            </StoreButton>
          ),
        )}
        <StoreButton variant="ghost" size="sm" aria-label="Trang sau" disabled={loading || page >= pages} onClick={() => goTo(page + 1)}>
          <ChevronRight aria-hidden />
        </StoreButton>
      </div>
    </nav>
  );
}
