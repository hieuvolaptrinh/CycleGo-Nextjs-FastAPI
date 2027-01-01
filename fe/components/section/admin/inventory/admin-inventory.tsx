"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownUp,
  Boxes,
  Check,
  EyeOff,
  History,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { adminApi, ApiRequestError } from "@/lib/api";
import {
  bulkUpdateInventory,
  listInventoryMovements,
  type AdminInventoryMovement,
} from "@/lib/api/admin-commerce";
import { validateStockInput, variantAction } from "@/lib/admin-inventory";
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
import { AdminPagination } from "../layout/admin-pagination";
import { VariantEditor } from "./variant-editor";

type StockFilter = "all" | "out" | "low" | "healthy" | "hidden";
type ProductOption = { value: string; label: string };

const countFormat = new Intl.NumberFormat("vi-VN");
const movementDateFormat = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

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

  const [activeTab, setActiveTab] = useState<"stock" | "movements">("stock");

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
  const [stockErrors, setStockErrors] = useState<Record<number, string>>({});
  const [savingSku, setSavingSku] = useState<string | null>(null);
  const [bulkValue, setBulkValue] = useState("");
  const [bulkSaving, setBulkSaving] = useState(false);

  // Server movements state
  const [movementSkuInput, setMovementSkuInput] = useState("");
  const [movementSkuFilter, setMovementSkuFilter] = useState("");
  const [movements, setMovements] = useState<AdminInventoryMovement[]>([]);
  const [loadingMovements, setLoadingMovements] = useState(false);
  const [loadingMoreMovements, setLoadingMoreMovements] = useState(false);
  const [hasMoreMovements, setHasMoreMovements] = useState(false);
  const [movementsError, setMovementsError] = useState("");
  const [movementsTick, setMovementsTick] = useState(0);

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

  // Load server inventory movements
  useEffect(() => {
    if (activeTab !== "movements") return;
    const controller = new AbortController();
    async function loadMovements() {
      setLoadingMovements(true);
      setMovementsError("");
      try {
        const items = await listInventoryMovements(
          { sku: movementSkuFilter || undefined, limit: 50 },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setMovements(items);
        setHasMoreMovements(items.length === 50);
      } catch (cause) {
        if (controller.signal.aborted) return;
        setMovementsError(
          cause instanceof ApiRequestError && [404, 405, 501].includes(cause.status)
            ? "Endpoint GET /admin/inventory/movements chưa sẵn sàng trên máy chủ hiện tại."
            : cause instanceof Error
              ? cause.message
              : "Không tải được lịch sử biến động kho.",
        );
      } finally {
        if (!controller.signal.aborted) setLoadingMovements(false);
      }
    }
    void loadMovements();
    return () => controller.abort();
  }, [activeTab, movementSkuFilter, movementsTick]);

  async function loadOlderMovements() {
    if (loadingMoreMovements || movements.length === 0) return;
    const lastId = movements[movements.length - 1].id;
    setLoadingMoreMovements(true);
    try {
      const older = await listInventoryMovements({
        sku: movementSkuFilter || undefined,
        limit: 50,
        before: lastId,
      });
      setMovements((prev) => [...prev, ...older]);
      setHasMoreMovements(older.length === 50);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Không tải thêm được lịch sử kho.");
    } finally {
      setLoadingMoreMovements(false);
    }
  }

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

  const dirtyVariants = useMemo(
    () =>
      variants.filter((v) => {
        const draftVal = (stockDrafts[v.id] ?? String(v.on_hand)).trim();
        return draftVal !== String(v.on_hand);
      }),
    [variants, stockDrafts],
  );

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
          attention: acc.attention + (item.is_active && item.available_quantity <= 3 ? 1 : 0),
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
      if (savingSku || bulkSaving) return;

      const raw = stockDrafts[variant.id] ?? String(variant.on_hand);
      const parsed = validateStockInput(raw);
      if (parsed.error || parsed.value === null) {
        setStockErrors((previous) => ({
          ...previous,
          [variant.id]: parsed.error ?? "Tồn kho không hợp lệ.",
        }));
        return;
      }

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
        setNotice(`Đã cập nhật tồn kho ${updated.sku} thành ${updated.on_hand}.`);
        setMovementsTick((v) => v + 1);
      } catch (cause) {
        setStockErrors((previous) => ({
          ...previous,
          [variant.id]: cause instanceof Error ? cause.message : "Không thể cập nhật tồn kho.",
        }));
      } finally {
        setSavingSku(null);
      }
    },
    [savingSku, bulkSaving, stockDrafts],
  );

  function applyBulkValueToFiltered() {
    const parsed = validateStockInput(bulkValue);
    if (parsed.error || parsed.value === null) {
      toast.error(parsed.error ?? "Nhập số lượng tồn kho hợp lệ.");
      return;
    }
    setStockDrafts((prev) => {
      const next = { ...prev };
      for (const variant of filteredVariants) {
        next[variant.id] = String(parsed.value);
      }
      return next;
    });
    toast.info(`Đã điền tồn = ${parsed.value} cho ${filteredVariants.length} SKU. Bấm “Lưu hàng loạt” để xác nhận.`);
  }

  async function handleBulkSave() {
    if (bulkSaving || dirtyVariants.length === 0) return;
    const nextErrors: Record<number, string> = {};
    const payloadItems: Array<{ sku: string; on_hand: number }> = [];

    for (const variant of dirtyVariants) {
      const parsed = validateStockInput(stockDrafts[variant.id] ?? "");
      if (parsed.error || parsed.value === null) {
        nextErrors[variant.id] = parsed.error ?? "Tồn kho không hợp lệ.";
      } else {
        payloadItems.push({ sku: variant.sku, on_hand: parsed.value });
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setStockErrors((prev) => ({ ...prev, ...nextErrors }));
      toast.error("Có dòng tồn kho chưa hợp lệ, vui lòng kiểm tra lại.");
      return;
    }

    setBulkSaving(true);
    setStockErrors({});
    setNotice("");
    try {
      const updatedList = await bulkUpdateInventory(payloadItems);
      const byId = new Map(updatedList.map((u) => [u.variant_id, u]));
      setVariants((prev) =>
        prev.map((item) => {
          const hit = byId.get(item.id);
          return hit
            ? {
                ...item,
                on_hand: hit.on_hand,
                reserved: hit.reserved,
                available_quantity: hit.available_quantity,
              }
            : item;
        }),
      );
      setStockDrafts((prev) => {
        const next = { ...prev };
        for (const hit of updatedList) {
          next[hit.variant_id] = String(hit.on_hand);
        }
        return next;
      });
      const msg = `Đã cập nhật hàng loạt tồn kho cho ${updatedList.length} SKU.`;
      setNotice(msg);
      toast.success(msg);
      setMovementsTick((v) => v + 1);
    } catch (cause) {
      const msg =
        cause instanceof ApiRequestError && [404, 405, 501].includes(cause.status)
          ? "Endpoint POST /admin/inventory/bulk chưa sẵn sàng trên máy chủ hiện tại."
          : cause instanceof Error
            ? cause.message
            : "Cập nhật hàng loạt thất bại.";
      toast.error(msg);
    } finally {
      setBulkSaving(false);
    }
  }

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
          <span className="whitespace-nowrap font-mono text-[12.5px] font-medium text-navy-900">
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
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[6px] bg-bg-subtle px-2 py-0.5 text-caption font-medium text-fg ring-1 ring-border"
                  >
                    {isColorAxisName(axis) ? (
                      <span
                        aria-hidden
                        className="size-2.5 shrink-0 rounded-full ring-1 ring-black/15"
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
        header: "Tồn kho",
        cell: ({ row }) => {
          const variant = row.original;
          const draftValue = stockDrafts[variant.id] ?? String(variant.on_hand);
          const rowError = stockErrors[variant.id];
          const dirty = draftValue.trim() !== String(variant.on_hand);
          const isSaving = savingSku === variant.sku;
          return (
            <div>
              <form
                noValidate
                className="flex items-center gap-1.5"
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
                  disabled={isSaving || bulkSaving}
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
                  className={cn(
                    "h-8 w-16 rounded-[8px] border bg-bg px-2 text-right text-body-sm tabular-nums text-fg focus-visible:outline-2 focus-visible:outline-brand-600 aria-[invalid=true]:border-danger-600",
                    dirty ? "border-brand-600 bg-brand-50/40" : "border-border",
                  )}
                />
                <StoreButton
                  type="submit"
                  variant={dirty ? "primary" : "secondary"}
                  size="sm"
                  className="h-8 rounded-[8px] px-2.5 text-caption"
                  loading={isSaving}
                  disabled={!dirty || isSaving || bulkSaving}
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
                aria-label={`Xem biến động kho ${variant.sku}`}
                title="Lịch sử biến động SKU"
                onClick={() => {
                  setMovementSkuInput(variant.sku);
                  setMovementSkuFilter(variant.sku);
                  setActiveTab("movements");
                }}
              >
                <History aria-hidden className="size-4" />
              </StoreButton>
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
    [bulkSaving, handleSaveStock, savingSku, stockDrafts, stockErrors],
  );

  const movementColumns = useMemo<ColumnDef<AdminInventoryMovement, unknown>[]>(
    () => [
      {
        accessorKey: "created_at",
        header: "Thời gian",
        cell: ({ row }) => (
          <time className="text-caption tabular-nums text-fg-muted" dateTime={row.original.created_at}>
            {movementDateFormat.format(new Date(row.original.created_at))}
          </time>
        ),
      },
      {
        accessorKey: "sku",
        header: "Mã SKU",
        cell: ({ row }) => (
          <span className="whitespace-nowrap font-mono text-[12.5px] font-medium text-navy-900">
            {row.original.sku}
          </span>
        ),
      },
      {
        id: "on_hand_delta",
        header: "Biến động tồn kho",
        accessorFn: (row) => row.on_hand_after - row.on_hand_before,
        cell: ({ row }) => {
          const delta = row.original.on_hand_after - row.original.on_hand_before;
          return (
            <div className="flex items-center gap-2 tabular-nums">
              <span className="text-fg-muted">
                {countFormat.format(row.original.on_hand_before)} →{" "}
                <strong className="text-navy-900">{countFormat.format(row.original.on_hand_after)}</strong>
              </span>
              {delta !== 0 ? (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                    delta > 0
                      ? "bg-success-50 text-success-600"
                      : "bg-danger-50 text-danger-600",
                  )}
                >
                  {delta > 0 ? `+${delta}` : delta}
                </span>
              ) : null}
            </div>
          );
        },
      },
      {
        id: "reserved_delta",
        header: "Đang giữ hàng",
        accessorFn: (row) => row.reserved_after - row.reserved_before,
        cell: ({ row }) => {
          const delta = row.original.reserved_after - row.original.reserved_before;
          return (
            <div className="flex items-center gap-2 tabular-nums text-fg-muted">
              <span>
                {countFormat.format(row.original.reserved_before)} →{" "}
                {countFormat.format(row.original.reserved_after)}
              </span>
              {delta !== 0 ? (
                <span className="rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-semibold text-navy-700">
                  {delta > 0 ? `+${delta}` : delta}
                </span>
              ) : null}
            </div>
          );
        },
      },
    ],
    [],
  );

  const hideTarget = deleteTarget ? variantAction(deleteTarget) === "hide" : false;

  return (
    <div className="space-y-5">
      <AdminHeading
        eyebrow="Sản phẩm & Kho"
        title="Kho hàng"
        description="Theo dõi tồn kho, cập nhật số lượng và tra cứu lịch sử thay đổi."
        action={
          <>
            <Link
              href="/admin/products"
              className={cn(
                storeButtonVariants({ variant: "secondary", size: "sm" }),
                "h-9 rounded-[8px] border border-border/80 bg-bg px-3.5 text-[13px] font-medium text-fg hover:bg-bg-subtle",
              )}
            >
              Trình sửa sản phẩm
            </Link>
            <StoreButton
              size="sm"
              className="h-9 rounded-[8px] px-3.5 text-[13px] font-medium"
              disabled={!selectedProduct}
              onClick={() => {
                setNotice("");
                setEditor("new");
              }}
            >
              <Plus aria-hidden className="size-4" /> Thêm biến thể lẻ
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
            label="Tổng tồn kho"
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

      <Tabs
        value={activeTab}
        onValueChange={(val) => setActiveTab(val as "stock" | "movements")}
        className="w-full space-y-4"
      >
        <TabsList className="group-data-horizontal/tabs:h-auto w-full flex-wrap justify-start gap-1 rounded-[10px] border border-border bg-bg p-1 sm:w-fit">
          <TabsTrigger value="stock" className="h-9 gap-2 rounded-[6px] px-3 text-caption font-medium sm:text-body-sm">
            <Boxes aria-hidden className="size-4" />
            Tồn kho
          </TabsTrigger>
          <TabsTrigger value="movements" className="h-9 gap-2 rounded-[6px] px-3 text-caption font-medium sm:text-body-sm">
            <ArrowDownUp aria-hidden className="size-4" />
            Lịch sử biến động kho
          </TabsTrigger>
        </TabsList>

        <TabsContent value="stock" className="space-y-4">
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

          <AdminDataTable
            ariaLabel="Danh sách biến thể và tồn kho"
            data={pagedVariants}
            columns={columns}
            loading={loadingProducts || loadingVariants}
            showColumnToggle
            getRowId={(row) => String(row.id)}
            toolbar={
              <div className="flex w-full flex-wrap items-center gap-2.5">
                <div className="min-w-60 flex-1 max-w-md">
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
                    <ComboboxTrigger
                      aria-label="Chọn sản phẩm quản lý kho"
                      className="h-9 w-full rounded-[8px] border-border text-body-sm"
                    >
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

                <label className="relative min-w-0 w-full sm:w-64 sm:shrink-0">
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
                    placeholder="Tìm SKU, màu hoặc cỡ…"
                    className="h-9 w-full rounded-[8px] border border-border bg-bg pl-9 pr-3 text-body-sm text-fg placeholder:text-fg-muted focus-visible:outline-2 focus-visible:outline-brand-600"
                  />
                </label>
              </div>
            }
            subToolbar={
              <>
                <div
                  role="group"
                  aria-label="Lọc tình trạng tồn kho"
                  className="inline-flex flex-wrap items-center gap-1 rounded-[8px] border border-border/70 bg-bg p-1"
                >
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
                        "h-7 rounded-[6px] px-2.5 text-[12.5px] font-medium transition-colors",
                        stockFilter === opt.value
                          ? "bg-bg text-navy-900 shadow-2xs ring-1 ring-border/75"
                          : "font-normal text-fg-muted hover:text-fg",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Bulk Stock Controls (POST /admin/inventory/bulk) */}
                {variants.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="hidden text-caption text-fg-muted xl:inline">Đặt nhanh:</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      inputMode="numeric"
                      aria-label="Số lượng tồn kho điền hàng loạt"
                      placeholder="Số tồn…"
                      value={bulkValue}
                      disabled={bulkSaving}
                      onChange={(e) => setBulkValue(e.target.value)}
                      className="h-8 w-24 rounded-[8px] border border-border bg-bg px-2.5 text-right text-caption tabular-nums text-fg placeholder:text-fg-muted [appearance:textfield] focus-visible:outline-2 focus-visible:outline-brand-600 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                    <StoreButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="h-8 rounded-[8px] border border-border bg-bg px-3 text-caption font-medium text-fg hover:bg-bg-subtle"
                      disabled={!bulkValue.trim() || bulkSaving || filteredVariants.length === 0}
                      onClick={applyBulkValueToFiltered}
                    >
                      Áp dụng ({filteredVariants.length})
                    </StoreButton>
                    <StoreButton
                      type="button"
                      variant={dirtyVariants.length > 0 ? "primary" : "secondary"}
                      size="sm"
                      className="h-8 rounded-[8px] px-3 text-caption"
                      loading={bulkSaving}
                      disabled={dirtyVariants.length === 0 || bulkSaving}
                      onClick={() => void handleBulkSave()}
                    >
                      <Save aria-hidden className="size-3.5" />
                      Lưu ({dirtyVariants.length})
                    </StoreButton>
                  </div>
                ) : null}
              </>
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
        </TabsContent>

        {/* SERVER INVENTORY MOVEMENTS TAB */}
        <TabsContent value="movements" className="space-y-4">
          {movementsError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-warning-50 px-4 py-3 text-body-sm text-warning-600"
            >
              <span className="flex items-center gap-2">
                <AlertCircle aria-hidden className="size-4 shrink-0" />
                {movementsError}
              </span>
              <StoreButton
                variant="secondary"
                size="sm"
                onClick={() => setMovementsTick((v) => v + 1)}
              >
                Thử lại
              </StoreButton>
            </div>
          ) : null}

          <AdminDataTable
            ariaLabel="Lịch sử biến động tồn kho"
            data={movements}
            columns={movementColumns}
            loading={loadingMovements}
            getRowId={(row) => String(row.id)}
            toolbar={
              <div className="flex w-full flex-wrap items-center justify-between gap-3">
                <form
                  role="search"
                  className="flex flex-wrap items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setMovementSkuFilter(movementSkuInput.trim());
                  }}
                >
                  <label className="relative min-w-0 w-full sm:w-72">
                    <span className="sr-only">Lọc lịch sử biến động theo mã SKU</span>
                    <Search
                      aria-hidden
                      className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
                    />
                    <input
                      type="search"
                      value={movementSkuInput}
                      onChange={(e) => setMovementSkuInput(e.target.value)}
                      placeholder="Nhập mã SKU chính xác…"
                      className="h-9 w-full rounded-[8px] border border-border bg-bg pl-9 pr-3 font-mono text-caption text-fg placeholder:text-fg-muted focus-visible:outline-2 focus-visible:outline-brand-600"
                    />
                  </label>
                  <StoreButton type="submit" variant="secondary" size="sm" className="h-9 rounded-[8px]">
                    Lọc SKU
                  </StoreButton>
                  {movementSkuFilter ? (
                    <StoreButton
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setMovementSkuInput("");
                        setMovementSkuFilter("");
                      }}
                    >
                      Xóa lọc
                    </StoreButton>
                  ) : null}
                </form>

                <StoreButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={loadingMovements}
                  onClick={() => setMovementsTick((v) => v + 1)}
                >
                  <RefreshCw aria-hidden className="size-3.5" />
                  Làm mới
                </StoreButton>
              </div>
            }
            emptyState={
              <div className="grid justify-items-center gap-2 px-4 py-12 text-center">
                <History aria-hidden className="size-8 text-fg-muted" />
                <p className="font-semibold text-navy-900">
                  {movementSkuFilter
                    ? `Chưa có biến động kho cho SKU “${movementSkuFilter}”`
                    : "Chưa có lịch sử biến động tồn kho"}
                </p>
                <p className="text-body-sm text-fg-muted">
                  Mọi lần điều chỉnh tồn kho, giữ hàng và trừ kho đơn hàng đều được máy chủ ghi nhận tại đây.
                </p>
              </div>
            }
            footer={
              hasMoreMovements ? (
                <div className="flex justify-center border-t border-border p-3">
                  <StoreButton
                    variant="secondary"
                    size="sm"
                    loading={loadingMoreMovements}
                    onClick={() => void loadOlderMovements()}
                  >
                    Tải thêm lịch sử cũ hơn
                  </StoreButton>
                </div>
              ) : null
            }
          />
        </TabsContent>
      </Tabs>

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
