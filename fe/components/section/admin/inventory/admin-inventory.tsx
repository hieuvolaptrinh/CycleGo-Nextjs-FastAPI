"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  AlertTriangle,
  Boxes,
  Check,
  EyeOff,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { StoreButton, storeButtonVariants } from "@/components/storefront/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxSearch,
  ComboboxTrigger,
} from "@/components/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { adminApi } from "@/lib/api";
import { validateStockInput, variantAction } from "@/lib/admin-inventory";
import { appendAdminNote } from "@/lib/admin-notes";
import { formatVnd } from "@/lib/format";
import type {
  AdminInventoryUpdateResponse,
  AdminProduct,
  AdminProductsPage,
  AdminVariant,
  AdminVariantDeleteResponse,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  getOptionEntries,
  isColorAxisName,
  resolveColorHex,
} from "@/lib/variant-options";
import { AdminDataTable } from "../layout/admin-data-table";
import { AdminHeading, AdminKpiCard } from "../layout/admin-heading";
import { AdminNotesPanel } from "../layout/admin-notes-panel";
import { AdminPagination } from "../layout/admin-pagination";
import { VariantEditor } from "./variant-editor";

type StockFilter = "all" | "out" | "low" | "healthy" | "hidden";
type ProductOption = { value: string; label: string };

const countFormat = new Intl.NumberFormat("vi-VN");

async function fetchAllProducts(signal: AbortSignal): Promise<AdminProduct[]> {
  const first = await adminApi.get<AdminProductsPage>("products?page=1&page_size=100", { signal });
  const items = [...first.items];
  const pages = Math.ceil(first.total / first.page_size);
  for (let page = 2; page <= pages; page++) {
    const next = await adminApi.get<AdminProductsPage>(`products?page=${page}&page_size=100`, {
      signal,
    });
    items.push(...next.items);
  }
  return items;
}

function StockBadge({ variant }: { variant: AdminVariant }) {
  if (!variant.is_active) {
    return (
      <span className="inline-flex h-6 items-center rounded-full bg-neutral-100 px-2.5 text-caption text-fg-muted">
        Đã ẩn
      </span>
    );
  }
  if (variant.available_quantity <= 0) {
    return (
      <span className="inline-flex h-6 items-center rounded-full bg-danger-50 px-2.5 text-caption font-medium text-danger-600">
        Hết hàng
      </span>
    );
  }
  if (variant.available_quantity <= 3) {
    return (
      <span className="inline-flex h-6 items-center rounded-full bg-warning-50 px-2.5 text-caption font-medium text-warning-600 tabular-nums">
        Còn {variant.available_quantity} chiếc
      </span>
    );
  }
  return (
    <span className="inline-flex h-6 items-center rounded-full bg-success-50 px-2.5 text-caption font-medium text-success-600">
      Còn hàng
    </span>
  );
}

export function AdminInventory() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedProductId = Number(searchParams.get("product_id") || "");

  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [productsAttempt, setProductsAttempt] = useState(0);

  const [selectedId, setSelectedId] = useState<number | null>(
    Number.isInteger(requestedProductId) && requestedProductId > 0 ? requestedProductId : null,
  );

  const [variants, setVariants] = useState<AdminVariant[]>([]);
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [skuSearch, setSkuSearch] = useState("");
  const [variantPage, setVariantPage] = useState(1);
  const [variantPageSize, setVariantPageSize] = useState(12);
  const [loadingVariants, setLoadingVariants] = useState(false);
  const [variantsError, setVariantsError] = useState("");
  const [variantsAttempt, setVariantsAttempt] = useState(0);

  const [stockDrafts, setStockDrafts] = useState<Record<number, string>>({});
  const [stockNotes, setStockNotes] = useState<Record<number, string>>({});
  const [stockErrors, setStockErrors] = useState<Record<number, string>>({});
  const [savingSku, setSavingSku] = useState<string | null>(null);
  const [notesRefreshKey, setNotesRefreshKey] = useState(0);

  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<AdminVariant | "new" | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminVariant | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoadingProducts(true);
      setProductsError("");
      try {
        const items = await fetchAllProducts(controller.signal);
        if (controller.signal.aborted) return;
        setProducts(items);
        setSelectedId((current) => {
          if (current && items.some((item) => item.id === current)) return current;
          if (
            Number.isInteger(requestedProductId) &&
            items.some((item) => item.id === requestedProductId)
          ) {
            return requestedProductId;
          }
          return items[0]?.id ?? null;
        });
      } catch (cause) {
        if (!controller.signal.aborted) {
          setProductsError(
            cause instanceof Error ? cause.message : "Không tải được danh sách sản phẩm.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoadingProducts(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [productsAttempt, requestedProductId]);

  useEffect(() => {
    if (!selectedId) {
      setVariants([]);
      return;
    }
    const controller = new AbortController();
    async function load() {
      setLoadingVariants(true);
      setVariantsError("");
      try {
        const items = await adminApi.get<AdminVariant[]>(`products/${selectedId}/variants`, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setVariants(items);
        setStockDrafts(
          Object.fromEntries(items.map((item) => [item.id, String(item.on_hand)])),
        );
        setStockErrors({});
      } catch (cause) {
        if (!controller.signal.aborted) {
          setVariantsError(
            cause instanceof Error ? cause.message : "Không tải được danh sách SKU.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoadingVariants(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [selectedId, variantsAttempt]);

  const selectedProduct = useMemo(
    () => products.find((item) => item.id === selectedId) ?? null,
    [products, selectedId],
  );

  const productOptions = useMemo<ProductOption[]>(
    () =>
      products.map((product) => ({
        value: String(product.id),
        label: `${product.name} (${product.category.name})`,
      })),
    [products],
  );

  const selectedProductOption = useMemo(
    () => productOptions.find((item) => item.value === String(selectedId ?? "")) ?? null,
    [productOptions, selectedId],
  );

  const filteredVariants = useMemo(() => {
    const q = skuSearch.trim().toLowerCase();
    return variants.filter((variant) => {
      if (stockFilter === "hidden" && variant.is_active) return false;
      if (stockFilter === "out" && (!variant.is_active || variant.available_quantity > 0)) {
        return false;
      }
      if (
        stockFilter === "low" &&
        (!variant.is_active || variant.available_quantity <= 0 || variant.available_quantity > 3)
      ) {
        return false;
      }
      if (stockFilter === "healthy" && (!variant.is_active || variant.available_quantity <= 3)) {
        return false;
      }
      if (!q) return true;
      if (variant.sku.toLowerCase().includes(q)) return true;
      return getOptionEntries(variant).some(
        ([k, v]) => k.toLowerCase().includes(q) || v.toLowerCase().includes(q),
      );
    });
  }, [variants, stockFilter, skuSearch]);

  const variantPageCount = Math.max(1, Math.ceil(filteredVariants.length / variantPageSize));
  const currentVariantPage = Math.min(variantPage, variantPageCount);
  const pagedVariants = filteredVariants.slice(
    (currentVariantPage - 1) * variantPageSize,
    currentVariantPage * variantPageSize,
  );

  const totals = useMemo(
    () =>
      variants.reduce(
        (acc, item) => ({
          onHand: acc.onHand + item.on_hand,
          reserved: acc.reserved + item.reserved,
          available: acc.available + item.available_quantity,
          attention:
            acc.attention + (item.is_active && item.available_quantity <= 3 ? 1 : 0),
        }),
        { onHand: 0, reserved: 0, available: 0, attention: 0 },
      ),
    [variants],
  );

  const selectProduct = useCallback(
    (productId: number) => {
      setSelectedId(productId);
      setVariantPage(1);
      setStockFilter("all");
      setSkuSearch("");
      setNotice("");
      router.replace(`/admin/inventory?product_id=${productId}`, { scroll: false });
    },
    [router],
  );

  const handleSaveStock = useCallback(
    async (event: FormEvent<HTMLFormElement>, variant: AdminVariant) => {
      event.preventDefault();
      if (savingSku) return;

      const raw = stockDrafts[variant.id] ?? String(variant.on_hand);
      const parsed = validateStockInput(raw);
      if (parsed.error || parsed.value === null) {
        setStockErrors((previous) => ({
          ...previous,
          [variant.id]: parsed.error ?? "Tồn kho không hợp lệ.",
        }));
        return;
      }

      const prevOnHand = variant.on_hand;
      const reasonNote = (stockNotes[variant.id] ?? "").trim();

      setSavingSku(variant.sku);
      setStockErrors((previous) => {
        const next = { ...previous };
        delete next[variant.id];
        return next;
      });
      setNotice("");

      try {
        const updated = await adminApi.patch<AdminInventoryUpdateResponse>(
          `inventory/${encodeURIComponent(variant.sku)}`,
          { on_hand: parsed.value },
        );
        setVariants((previous) =>
          previous.map((item) =>
            item.id === variant.id
              ? {
                  ...item,
                  on_hand: updated.on_hand,
                  reserved: updated.reserved,
                  available_quantity: updated.available_quantity,
                }
              : item,
          ),
        );
        setStockDrafts((previous) => ({ ...previous, [variant.id]: String(updated.on_hand) }));
        if (selectedId) {
          const noteBody = reasonNote || `Điều chỉnh tồn kho từ ${prevOnHand} → ${updated.on_hand}`;
          appendAdminNote(
            "inventory",
            selectedId,
            noteBody,
            `${updated.sku} (${prevOnHand} → ${updated.on_hand})`,
          );
          setStockNotes((prev) => ({ ...prev, [variant.id]: "" }));
          setNotesRefreshKey((k) => k + 1);
        }
        setNotice(`Đã cập nhật tồn kho ${updated.sku} thành ${updated.on_hand}.`);
      } catch (cause) {
        setStockErrors((previous) => ({
          ...previous,
          [variant.id]: cause instanceof Error ? cause.message : "Không thể cập nhật tồn kho.",
        }));
      } finally {
        setSavingSku(null);
      }
    },
    [savingSku, stockDrafts, stockNotes, selectedId],
  );

  async function confirmDelete() {
    if (!deleteTarget || !selectedProduct || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const result = await adminApi.delete<AdminVariantDeleteResponse>(
        `products/${selectedProduct.id}/variants/${deleteTarget.id}`,
      );
      setNotice(
        result.soft_deleted
          ? `Đã ẩn bán biến thể ${deleteTarget.sku}.`
          : `Đã xóa biến thể ${deleteTarget.sku}.`,
      );
      setDeleteTarget(null);
      setVariantsAttempt((value) => value + 1);
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : "Thao tác chưa hoàn tất.");
    } finally {
      setDeleting(false);
    }
  }

  const columns = useMemo<ColumnDef<AdminVariant, unknown>[]>(
    () => [
      {
        accessorKey: "sku",
        header: "SKU",
        cell: ({ row }) => (
          <span className="font-mono text-caption font-semibold text-navy-900">
            {row.original.sku}
          </span>
        ),
      },
      {
        id: "options",
        header: "Phân loại",
        enableSorting: false,
        cell: ({ row }) => {
          const entries = getOptionEntries(row.original);
          return (
            <div className="flex flex-wrap gap-1">
              {entries.length > 0 ? (
                entries.map(([axis, value]) => (
                  <span
                    key={axis}
                    className="inline-flex items-center gap-1 rounded-md bg-bg-subtle px-2 py-0.5 text-caption font-medium text-fg ring-1 ring-border"
                  >
                    {isColorAxisName(axis) ? (
                      <span
                        aria-hidden
                        className="size-2.5 rounded-full ring-1 ring-black/15"
                        style={{
                          backgroundColor: resolveColorHex(value, row.original.color_hex),
                        }}
                      />
                    ) : null}
                    <span className="text-fg-muted">{axis}:</span>
                    <span>{value}</span>
                  </span>
                ))
              ) : (
                <span className="text-fg-muted">Mặc định</span>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "unit_price_minor",
        header: "Giá bán",
        meta: { headerClassName: "text-right", cellClassName: "text-right font-medium tabular-nums" },
        cell: ({ row }) => formatVnd(row.original.unit_price_minor),
      },
      {
        accessorKey: "on_hand",
        header: "Điều chỉnh tồn & ghi chú",
        cell: ({ row }) => {
          const variant = row.original;
          const draftValue = stockDrafts[variant.id] ?? String(variant.on_hand);
          const noteValue = stockNotes[variant.id] ?? "";
          const rowError = stockErrors[variant.id];
          const dirty = draftValue.trim() !== String(variant.on_hand);
          const isSaving = savingSku === variant.sku;
          return (
            <div>
              <form
                noValidate
                className="flex flex-wrap items-center gap-1.5"
                onSubmit={(event) => void handleSaveStock(event, variant)}
              >
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  aria-label={`Tồn kho cho ${variant.sku}`}
                  aria-invalid={Boolean(rowError)}
                  value={draftValue}
                  disabled={isSaving}
                  onChange={(event) => {
                    setStockDrafts((previous) => ({
                      ...previous,
                      [variant.id]: event.target.value,
                    }));
                    setStockErrors((previous) => {
                      if (!previous[variant.id]) return previous;
                      const next = { ...previous };
                      delete next[variant.id];
                      return next;
                    });
                  }}
                  className="h-9 w-20 rounded-md border border-border bg-bg px-2 text-right text-body-sm tabular-nums text-fg focus-visible:outline-2 focus-visible:outline-brand-600 aria-[invalid=true]:border-danger-600"
                />
                <input
                  type="text"
                  maxLength={120}
                  placeholder="Ghi chú lý do…"
                  aria-label={`Ghi chú điều chỉnh kho cho ${variant.sku}`}
                  value={noteValue}
                  disabled={isSaving}
                  onChange={(event) =>
                    setStockNotes((prev) => ({ ...prev, [variant.id]: event.target.value }))
                  }
                  className="h-9 w-36 rounded-md border border-border bg-bg px-2 text-caption text-fg placeholder:text-fg-muted focus-visible:outline-2 focus-visible:outline-brand-600"
                />
                <StoreButton
                  type="submit"
                  variant="secondary"
                  size="sm"
                  loading={isSaving}
                  disabled={!dirty || isSaving}
                  aria-label={`Lưu tồn kho ${variant.sku}`}
                >
                  {!isSaving ? <Check aria-hidden className="size-3.5" /> : null}
                  Lưu
                </StoreButton>
              </form>
              {rowError ? (
                <p role="alert" className="mt-1 text-caption text-danger-600">
                  {rowError}
                </p>
              ) : null}
            </div>
          );
        },
      },
      {
        accessorKey: "reserved",
        header: "Đang giữ",
        meta: {
          headerClassName: "hidden lg:table-cell text-right",
          cellClassName: "hidden lg:table-cell text-right tabular-nums text-fg-muted",
        },
      },
      {
        accessorKey: "available_quantity",
        header: "Còn bán",
        meta: {
          headerClassName: "text-right",
          cellClassName: "text-right font-semibold tabular-nums text-navy-900",
        },
      },
      {
        id: "status",
        header: "Trạng thái",
        accessorFn: (row) => (row.is_active ? row.available_quantity : -1),
        cell: ({ row }) => <StockBadge variant={row.original} />,
      },
      {
        id: "actions",
        header: "Thao tác",
        enableSorting: false,
        enableHiding: false,
        meta: { headerClassName: "text-right", cellClassName: "text-right" },
        cell: ({ row }) => {
          const variant = row.original;
          const action = variantAction(variant);
          return (
            <div className="flex justify-end gap-1">
              <StoreButton
                variant="ghost"
                className="size-9 px-0"
                aria-label={`Sửa biến thể ${variant.sku}`}
                title="Sửa biến thể"
                onClick={() => {
                  setNotice("");
                  setEditor(variant);
                }}
              >
                <Pencil aria-hidden className="size-4" />
              </StoreButton>
              {action ? (
                <StoreButton
                  variant="ghost"
                  className="size-9 px-0 text-danger-600 hover:bg-danger-50 hover:text-danger-600"
                  aria-label={`${action === "hide" ? "Ẩn bán" : "Xóa"} biến thể ${variant.sku}`}
                  title={action === "hide" ? "Ẩn bán" : "Xóa biến thể"}
                  onClick={() => {
                    setDeleteError("");
                    setDeleteTarget(variant);
                  }}
                >
                  {action === "hide" ? (
                    <EyeOff aria-hidden className="size-4" />
                  ) : (
                    <Trash2 aria-hidden className="size-4" />
                  )}
                </StoreButton>
              ) : null}
            </div>
          );
        },
      },
    ],
    [handleSaveStock, savingSku, stockDrafts, stockErrors, stockNotes],
  );

  const hideTarget = deleteTarget ? variantAction(deleteTarget) === "hide" : false;

  return (
    <div className="space-y-5">
      <AdminHeading
        eyebrow="Sản phẩm & Kho"
        title="Kho hàng &amp; Biến thể"
        description="Tìm nhanh sản phẩm, lọc tình trạng tồn kho theo SKU, điều chỉnh số lượng và lưu nhật ký ghi chú kiểm kho."
        action={
          <>
            <Link
              href="/admin/products"
              className={storeButtonVariants({ variant: "secondary" })}
            >
              Trình sửa sản phẩm
            </Link>
            <StoreButton
              disabled={!selectedProduct}
              onClick={() => {
                setNotice("");
                setEditor("new");
              }}
            >
              <Plus aria-hidden /> Thêm biến thể lẻ
            </StoreButton>
          </>
        }
      />

      {selectedProduct ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <AdminKpiCard
            label="Số SKU của sản phẩm"
            value={countFormat.format(variants.length)}
            icon={Boxes}
            tone="navy"
          />
          <AdminKpiCard
            label="Tổng tồn kho (on-hand)"
            value={countFormat.format(totals.onHand)}
            icon={Package}
            tone="brand"
          />
          <AdminKpiCard
            label="Còn bán khả dụng"
            value={countFormat.format(totals.available)}
            hint={`Đang giữ trong đơn: ${countFormat.format(totals.reserved)}`}
            icon={Check}
            tone="success"
          />
          <AdminKpiCard
            label="SKU sắp hết / hết (≤ 3)"
            value={countFormat.format(totals.attention)}
            icon={AlertTriangle}
            tone={totals.attention > 0 ? "warning" : "navy"}
          />
        </div>
      ) : null}

      {notice ? (
        <p role="status" className="rounded-xl bg-success-50 px-4 py-3 text-body-sm text-success-600">
          {notice}
        </p>
      ) : null}

      {productsError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl bg-danger-50 px-4 py-3 text-body-sm text-danger-600"
        >
          <span>{productsError}</span>
          <StoreButton
            variant="ghost"
            size="sm"
            onClick={() => setProductsAttempt((value) => value + 1)}
          >
            Thử lại
          </StoreButton>
        </div>
      ) : null}

      {variantsError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl bg-danger-50 px-4 py-3 text-body-sm text-danger-600"
        >
          <span>{variantsError}</span>
          <StoreButton
            variant="ghost"
            size="sm"
            onClick={() => setVariantsAttempt((value) => value + 1)}
          >
            Thử lại
          </StoreButton>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <AdminDataTable
          ariaLabel="Danh sách biến thể và tồn kho"
          data={pagedVariants}
          columns={columns}
          loading={loadingProducts || loadingVariants}
          showColumnToggle
          getRowId={(row) => String(row.id)}
          toolbar={
            <div className="flex w-full flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-64 flex-1 max-w-md">
                  <Combobox
                    items={productOptions}
                    value={selectedProductOption}
                    itemToStringLabel={(item: ProductOption) => item.label}
                    isItemEqualToValue={(a: ProductOption, b: ProductOption) =>
                      a.value === b.value
                    }
                    onValueChange={(next: ProductOption | null) => {
                      if (next) selectProduct(Number(next.value));
                    }}
                  >
                    <ComboboxTrigger aria-label="Chọn sản phẩm quản lý kho" className="w-full">
                      <span className="truncate">
                        {selectedProductOption?.label ??
                          (loadingProducts ? "Đang tải sản phẩm…" : "Chọn sản phẩm…")}
                      </span>
                    </ComboboxTrigger>
                    <ComboboxContent className="min-w-72">
                      <ComboboxSearch placeholder="Tìm nhanh sản phẩm…" />
                      <ComboboxEmpty>Không tìm thấy sản phẩm</ComboboxEmpty>
                      <ComboboxList>
                        {(item: ProductOption) => (
                          <ComboboxItem key={item.value} value={item}>
                            {item.label}
                          </ComboboxItem>
                        )}
                      </ComboboxList>
                    </ComboboxContent>
                  </Combobox>
                </div>

                <label className="relative min-w-52">
                  <span className="sr-only">Tìm SKU hoặc phân loại</span>
                  <Search
                    aria-hidden
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
                  />
                  <input
                    type="search"
                    value={skuSearch}
                    onChange={(e) => {
                      setSkuSearch(e.target.value);
                      setVariantPage(1);
                    }}
                    placeholder="Lọc SKU, màu, size…"
                    className="h-10 w-full rounded-lg border border-border bg-bg pl-9 pr-3 text-body-sm text-fg focus-visible:outline-2 focus-visible:outline-brand-600"
                  />
                </label>
              </div>

              <div role="group" aria-label="Lọc tình trạng tồn kho" className="flex flex-wrap gap-1.5">
                {(
                  [
                    { value: "all", label: `Tất cả (${variants.length})` },
                    { value: "out", label: "Hết hàng" },
                    { value: "low", label: "Sắp hết (≤ 3)" },
                    { value: "healthy", label: "Còn nhiều (> 3)" },
                    { value: "hidden", label: "Đã ẩn" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={stockFilter === opt.value}
                    onClick={() => {
                      setStockFilter(opt.value);
                      setVariantPage(1);
                    }}
                    className={cn(
                      "h-8 rounded-lg px-3 text-caption font-medium transition-colors",
                      stockFilter === opt.value
                        ? "bg-brand-600 text-white"
                        : "bg-navy-50 text-navy-700 hover:bg-navy-100",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          }
          emptyState={
            <div className="grid justify-items-center gap-2 px-4 py-12 text-center">
              <Boxes aria-hidden className="size-8 text-fg-muted" />
              <h2 className="font-semibold text-navy-900">
                {!selectedProduct
                  ? "Chưa có sản phẩm"
                  : variants.length === 0
                    ? "Chưa có biến thể nào"
                    : "Không có SKU khớp bộ lọc"}
              </h2>
              {selectedProduct && variants.length > 0 ? (
                <StoreButton
                  variant="secondary"
                  onClick={() => {
                    setStockFilter("all");
                    setSkuSearch("");
                  }}
                >
                  Xóa bộ lọc
                </StoreButton>
              ) : selectedProduct ? (
                <StoreButton variant="secondary" onClick={() => setEditor("new")}>
                  Thêm biến thể đầu tiên
                </StoreButton>
              ) : null}
            </div>
          }
          footer={
            filteredVariants.length > 0 ? (
              <AdminPagination
                ariaLabel="Phân trang biến thể"
                page={currentVariantPage}
                pageSize={variantPageSize}
                total={filteredVariants.length}
                loading={false}
                sizeOptions={[12, 24, 48]}
                onPageChange={setVariantPage}
                onPageSizeChange={(size) => {
                  setVariantPageSize(size);
                  setVariantPage(1);
                }}
              />
            ) : null
          }
        />

        {selectedProduct ? (
          <AdminNotesPanel
            key={`${selectedProduct.id}-${notesRefreshKey}`}
            entity="inventory"
            entityId={selectedProduct.id}
            title="Nhật ký ghi chú kho"
            placeholder="VD: Nhập thêm lô hàng ngày 30/12, kiểm kê kho thực tế…"
            className="self-start"
          />
        ) : null}
      </div>

      {editor && selectedProduct ? (
        <VariantEditor
          product={selectedProduct}
          variant={editor === "new" ? null : editor}
          onClose={() => setEditor(null)}
          onSaved={(saved, created) => {
            setNotice(
              created ? `Đã thêm biến thể ${saved.sku}.` : `Đã cập nhật biến thể ${saved.sku}.`,
            );
            setEditor(null);
            setVariantsAttempt((value) => value + 1);
          }}
        />
      ) : null}

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
      >
        <DialogContent showCloseButton={!deleting} className="p-6">
          <DialogHeader>
            <DialogTitle className="pr-5 text-h3">
              {hideTarget ? "Ẩn bán" : "Xóa"} biến thể “{deleteTarget?.sku}”?
            </DialogTitle>
            <DialogDescription>
              {hideTarget
                ? "Biến thể này đã từng xuất hiện trong đơn hàng nên sẽ được ẩn khỏi cửa hàng để giữ lịch sử giao dịch."
                : "Biến thể và dòng tồn kho tương ứng sẽ bị xóa vĩnh viễn. Nếu đã phát sinh giao dịch, hệ thống sẽ tự động ẩn bán."}
            </DialogDescription>
          </DialogHeader>
          {deleteError ? (
            <p role="alert" className="text-body-sm text-danger-600">
              {deleteError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <StoreButton
              variant="secondary"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Hủy
            </StoreButton>
            <StoreButton variant="danger" loading={deleting} onClick={() => void confirmDelete()}>
              {hideTarget ? "Ẩn bán" : "Xóa biến thể"}
            </StoreButton>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
