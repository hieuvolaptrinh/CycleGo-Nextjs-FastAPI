"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Bike,
  Boxes,
  EyeOff,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { StoreButton, storeButtonVariants } from "@/components/storefront/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { adminApi } from "@/lib/api";
import {
  canRestoreProduct,
  productAction,
  productListPath,
  productStockMetrics,
} from "@/lib/admin-product";
import { formatVnd } from "@/lib/format";
import type { AdminProduct, AdminProductsPage } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AdminDataTable } from "../layout/admin-data-table";
import { AdminHeading, AdminKpiCard } from "../layout/admin-heading";
import { AdminPagination } from "../layout/admin-pagination";
import { ProductEditor } from "./product-editor";

const countFormat = new Intl.NumberFormat("vi-VN");

function formatPriceRange(product: AdminProduct) {
  const { min_price_minor: min, max_price_minor: max } = product;
  if (min === null) return "Chưa có giá";
  return max !== null && max !== min ? `${formatVnd(min)} – ${formatVnd(max)}` : formatVnd(min);
}

type TypeFilter = "all" | "bicycle" | "accessory";
type StatusFilter = "all" | "active" | "hidden" | "low";

export function AdminProducts() {
  const [search, setSearch] = useState("");
  const [request, setRequest] = useState({ query: "", page: 1 });
  const [pageSize, setPageSize] = useState(12);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [data, setData] = useState<AdminProductsPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<AdminProduct | "new" | null>(null);
  const [target, setTarget] = useState<AdminProduct | null>(null);
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);
  const [restoringId, setRestoringId] = useState<number | null>(null);
  const hide = target && productAction(target) === "hide";

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const result = await adminApi.get<AdminProductsPage>(
          productListPath(request.query, request.page, pageSize),
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        const last = Math.max(1, Math.ceil(result.total / result.page_size));
        if (request.page > last) {
          setRequest({ ...request, page: last });
          return;
        }
        setData(result);
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Không tải được sản phẩm.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [request, pageSize]);

  const filteredItems = useMemo(() => {
    const items = data?.items ?? [];
    return items.filter((product) => {
      if (typeFilter !== "all" && product.product_type !== typeFilter) return false;
      if (statusFilter === "active" && !product.is_active) return false;
      if (statusFilter === "hidden" && product.is_active) return false;
      if (statusFilter === "low") {
        const stock = productStockMetrics(product);
        if (stock.available > 3) return false;
      }
      return true;
    });
  }, [data, typeFilter, statusFilter]);

  const pageStats = useMemo(() => {
    const items = data?.items ?? [];
    const active = items.filter((p) => p.is_active).length;
    const totalVariants = items.reduce((s, p) => s + productStockMetrics(p).variants, 0);
    const lowStock = items.filter((p) => productStockMetrics(p).available <= 3).length;
    return { active, totalVariants, lowStock };
  }, [data]);

  async function confirmAction() {
    if (!target || saving) return;
    setSaving(true);
    setActionError("");
    try {
      const endpoint = `products/${target.id}`;
      let hidden = Boolean(hide);
      if (hide) await adminApi.patch(endpoint, { is_active: false });
      else hidden = (await adminApi.delete<{ soft_deleted: boolean }>(endpoint)).soft_deleted;
      setNotice(`${hidden ? "Đã ẩn bán " : "Đã xóa "}${target.name}.`);
      setData((previous) =>
        !previous
          ? previous
          : {
              ...previous,
              total: previous.total - (hidden ? 0 : 1),
              items: hidden
                ? previous.items.map((p) => (p.id === target.id ? { ...p, is_active: false } : p))
                : previous.items.filter((p) => p.id !== target.id),
            },
      );
      setTarget(null);
      setRequest((previous) => ({ ...previous }));
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Thao tác chưa hoàn tất.");
    } finally {
      setSaving(false);
    }
  }

  const restoreProduct = useCallback(
    async (product: AdminProduct) => {
      if (restoringId !== null) return;
      setRestoringId(product.id);
      setError("");
      setNotice("");
      try {
        const updated = await adminApi.patch<AdminProduct>(`products/${product.id}`, {
          is_active: true,
        });
        setData((previous) =>
          !previous
            ? previous
            : {
                ...previous,
                items: previous.items.map((item) =>
                  item.id === product.id ? { ...item, ...updated, is_active: true } : item,
                ),
              },
        );
        setNotice(`Đã mở bán lại ${product.name}.`);
        setRequest((previous) => ({ ...previous }));
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Không thể mở bán lại sản phẩm.");
      } finally {
        setRestoringId(null);
      }
    },
    [restoringId],
  );

  const columns = useMemo<ColumnDef<AdminProduct, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Sản phẩm",
        cell: ({ row }) => {
          const product = row.original;
          const Icon = product.product_type === "bicycle" ? Bike : Package;
          return (
            <div className="flex items-center gap-3">
              <span className="relative hidden size-10 sm:grid shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-navy-50 text-navy-700">
                <Icon aria-hidden className="size-4" />
                {product.image_urls[0] && !product.image_urls[0].startsWith("//") ? (
                  <Image
                    key={product.image_urls[0]}
                    unoptimized
                    fill
                    alt=""
                    src={product.image_urls[0]}
                    className="object-cover"
                    onError={(event) => {
                      event.currentTarget.hidden = true;
                    }}
                  />
                ) : null}
              </span>
              <div className="min-w-0 w-36 sm:w-40 xl:w-44 2xl:w-64">
                <p title={product.name} className="line-clamp-2 font-medium leading-5 text-navy-900">{product.name}</p>
                <p className="truncate text-caption text-fg-muted">
                  {product.brand?.name || (product.product_type === "bicycle" ? "Xe đạp" : "Phụ kiện")}
                  <span className="2xl:hidden"> · {product.category.name}</span>
                </p>
                <p className="mt-1 text-caption font-medium text-fg sm:hidden">{formatPriceRange(product)}</p>
                <p className="text-caption text-fg-muted sm:hidden">{product.is_active ? "Đang bán" : "Đã ẩn"} · Còn {countFormat.format(productStockMetrics(product).available)}</p>
              </div>
            </div>
          );
        },
      },
      {
        id: "category",
        accessorFn: (row) => row.category.name,
        header: "Danh mục",
        meta: { headerClassName: "hidden 2xl:table-cell", cellClassName: "hidden 2xl:table-cell text-fg-muted" },
      },
      {
        id: "price",
        accessorFn: (row) => row.min_price_minor ?? -1,
        header: "Giá bán",
        meta: { headerClassName: "hidden sm:table-cell text-right", cellClassName: "hidden sm:table-cell text-right font-medium tabular-nums whitespace-nowrap" },
        cell: ({ row }) => formatPriceRange(row.original),
      },
      {
        id: "variants",
        accessorFn: (row) => productStockMetrics(row).variants,
        header: "Biến thể",
        meta: {
          headerClassName: "hidden 2xl:table-cell text-center",
          cellClassName: "hidden 2xl:table-cell text-center tabular-nums text-fg-muted",
        },
        cell: ({ row }) => countFormat.format(productStockMetrics(row.original).variants),
      },
      {
        id: "on_hand",
        accessorFn: (row) => productStockMetrics(row).onHand,
        header: "Tồn kho",
        meta: {
          headerClassName: "hidden 2xl:table-cell text-center",
          cellClassName: "hidden 2xl:table-cell text-center tabular-nums text-fg-muted",
        },
        cell: ({ row }) => countFormat.format(productStockMetrics(row.original).onHand),
      },
      {
        id: "available",
        accessorFn: (row) => productStockMetrics(row).available,
        header: "Còn bán",
        meta: {
          headerClassName: "hidden sm:table-cell text-center",
          cellClassName: "hidden sm:table-cell text-center tabular-nums",
        },
        cell: ({ row }) => {
          const available = productStockMetrics(row.original).available;
          const tone =
            available === 0
              ? "font-semibold text-danger-600"
              : available <= 3
                ? "font-semibold text-warning-600"
                : "text-fg";
          return <span className={tone}>{countFormat.format(available)}</span>;
        },
      },
      {
        accessorKey: "is_active",
        header: "Trạng thái",
        meta: { headerClassName: "hidden sm:table-cell", cellClassName: "hidden sm:table-cell" },
        cell: ({ row }) => {
          const active = row.original.is_active;
          return (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-caption font-medium whitespace-nowrap",
                active ? "bg-success-50 text-success-600" : "bg-neutral-100 text-fg-muted",
              )}
            >
              <span className="size-1.5 rounded-full bg-current" />
              {active ? "Đang bán" : "Đã ẩn"}
            </span>
          );
        },
      },
      {
        id: "actions",
        header: "Thao tác",
        enableSorting: false,
        enableHiding: false,
        meta: {
          headerClassName: "sticky right-0 z-20 border-l border-border bg-bg-subtle text-right",
          cellClassName: "sticky right-0 border-l border-border bg-bg text-right group-hover:bg-bg-subtle",
        },
        cell: ({ row }) => {
          const product = row.original;
          const action = productAction(product);
          const canRestore = canRestoreProduct(product);
          const label = action === "hide" ? "Ẩn bán " : "Xóa ";
          return (
            <div className="grid grid-cols-2 justify-items-end gap-1 sm:flex sm:items-center sm:justify-end">
              {canRestore ? (
                <StoreButton
                  variant="secondary"
                  size="sm"
                  loading={restoringId === product.id}
                  disabled={restoringId !== null && restoringId !== product.id}
                  title="Bán lại"
                  aria-label={`Bán lại ${product.name}`}
                  onClick={() => void restoreProduct(product)}
                >
                  <RotateCcw aria-hidden className="size-3.5" />
                  <span className="hidden 2xl:inline">Bán lại</span>
                </StoreButton>
              ) : null}
              <Link
                href={`/admin/inventory?product_id=${product.id}`}
                className={storeButtonVariants({ variant: "ghost", className: "size-9 px-0" })}
                aria-label={`Biến thể và tồn kho ${product.name}`}
                title="Biến thể & tồn kho"
              >
                <Boxes aria-hidden className="size-4" />
              </Link>
              <StoreButton
                variant="ghost"
                className="size-9 px-0"
                aria-label={`Sửa ${product.name}`}
                title="Sửa sản phẩm & biến thể"
                onClick={() => setEditor(product)}
              >
                <Pencil aria-hidden className="size-4" />
              </StoreButton>
              {action ? (
                <StoreButton
                  variant="ghost"
                  className="size-9 px-0 text-danger-600 hover:bg-danger-50 hover:text-danger-600"
                  aria-label={label + product.name}
                  title={label.trim()}
                  onClick={() => {
                    setActionError("");
                    setTarget(product);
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
    [restoreProduct, restoringId],
  );

  return (
    <div className="space-y-5">
      <AdminHeading
        eyebrow="Sản phẩm & Kho"
        title="Sản phẩm"
        description="Quản lý sản phẩm, giá bán và tình trạng còn hàng."
        action={
          <>
            <Link
              href="/admin/categories"
              className={cn(
                storeButtonVariants({ variant: "secondary", size: "sm" }),
                "h-9 rounded-[8px] border border-border/80 bg-bg px-3.5 text-[13px] font-medium text-fg hover:bg-bg-subtle",
              )}
            >
              Danh mục
            </Link>
            <StoreButton
              size="sm"
              className="h-9 rounded-[8px] px-3.5 text-[13px] font-medium"
              onClick={() => setEditor("new")}
            >
              <Plus aria-hidden className="size-4" /> Thêm sản phẩm
            </StoreButton>
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminKpiCard
          label="Tổng sản phẩm"
          value={data ? countFormat.format(data.total) : "—"}
          hint="Toàn bộ danh mục cửa hàng"
          icon={Package}
          tone="brand"
        />
        <AdminKpiCard
          label="Đang mở bán (trang này)"
          value={data ? countFormat.format(pageStats.active) : "—"}
          hint={`Trên ${data?.items.length ?? 0} sản phẩm đang hiển thị`}
          icon={Bike}
          tone="success"
        />
        <AdminKpiCard
          label="Tổng biến thể (trang này)"
          value={data ? countFormat.format(pageStats.totalVariants) : "—"}
          hint="Bao gồm tất cả trục phân loại"
          icon={Boxes}
          tone="navy"
        />
        <AdminKpiCard
          label="Cần nhập thêm (≤ 3)"
          value={data ? countFormat.format(pageStats.lowStock) : "—"}
          hint="Sản phẩm sắp hết hoặc hết hàng"
          icon={EyeOff}
          tone={pageStats.lowStock > 0 ? "warning" : "navy"}
        />
      </div>

      {notice ? (
        <p role="status" className="rounded-xl bg-success-50 px-4 py-3 text-body-sm text-success-600">
          {notice}
        </p>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl bg-danger-50 px-4 py-3 text-body-sm text-danger-600"
        >
          <span>{error}</span>
          <StoreButton variant="ghost" size="sm" onClick={() => setRequest({ ...request })}>
            Thử lại
          </StoreButton>
        </div>
      ) : null}

      <AdminDataTable
        ariaLabel="Danh sách sản phẩm"
        data={filteredItems}
        columns={columns}
        loading={loading}
        showColumnToggle
        getRowId={(row) => String(row.id)}
        toolbar={
          <div className="flex w-full flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Lọc loại sản phẩm"
                className="inline-flex items-center gap-1 rounded-[8px] border border-border/70 bg-bg-subtle p-1"
              >
                {(
                  [
                    { value: "all", label: "Tất cả" },
                    { value: "bicycle", label: "Xe đạp" },
                    { value: "accessory", label: "Phụ kiện" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={typeFilter === opt.value}
                    onClick={() => setTypeFilter(opt.value)}
                    className={cn(
                      "h-7 rounded-[6px] px-2.5 text-caption font-medium transition-colors",
                      typeFilter === opt.value
                        ? "bg-bg text-navy-900 shadow-2xs"
                        : "text-fg-muted hover:text-fg",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <select
                aria-label="Lọc trạng thái sản phẩm"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                className="h-9 rounded-[8px] border border-border bg-bg px-2.5 py-0 text-caption leading-normal text-fg focus-visible:outline-2 focus-visible:outline-brand-600"
              >
                <option value="all">Mọi trạng thái</option>
                <option value="active">Đang mở bán</option>
                <option value="hidden">Đã ẩn</option>
                <option value="low">Sắp hết / Hết hàng</option>
              </select>
            </div>

            <form
              role="search"
              className="flex w-full gap-2 sm:w-auto"
              onSubmit={(event) => {
                event.preventDefault();
                setNotice("");
                setRequest({ query: search.trim(), page: 1 });
              }}
            >
              <label className="relative min-w-0 flex-1 sm:w-64">
                <span className="sr-only">Tìm sản phẩm</span>
                <Search
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
                />
                <input
                  type="search"
                  maxLength={100}
                  placeholder="Tìm tên sản phẩm…"
                  className="h-9 w-full rounded-[8px] border border-border bg-bg pl-9 pr-3 text-body-sm text-fg placeholder:text-fg-muted focus-visible:outline-2 focus-visible:outline-brand-600"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
              <StoreButton type="submit" variant="secondary" size="sm" className="h-9 rounded-[8px]">
                Tìm
              </StoreButton>
            </form>
          </div>
        }
        emptyState={
          <div className="grid justify-items-center gap-2 px-4 py-12 text-center">
            <Package aria-hidden className="size-8 text-fg-muted" />
            <h3 className="font-semibold text-navy-900">
              {request.query || typeFilter !== "all" || statusFilter !== "all"
                ? "Không tìm thấy sản phẩm phù hợp"
                : "Chưa có sản phẩm"}
            </h3>
            <StoreButton
              variant="secondary"
              onClick={() => {
                if (!request.query && typeFilter === "all" && statusFilter === "all") {
                  setEditor("new");
                  return;
                }
                setSearch("");
                setTypeFilter("all");
                setStatusFilter("all");
                setRequest({ query: "", page: 1 });
              }}
            >
              {request.query || typeFilter !== "all" || statusFilter !== "all"
                ? "Xóa bộ lọc"
                : "Thêm sản phẩm đầu tiên"}
            </StoreButton>
          </div>
        }
        footer={
          data ? (
            <AdminPagination
              ariaLabel="Phân trang sản phẩm"
              page={data.page}
              pageSize={pageSize}
              total={data.total}
              loading={loading}
              sizeOptions={[12, 24, 48]}
              onPageChange={(page) => setRequest((current) => ({ ...current, page }))}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setRequest((current) => ({ ...current, page: 1 }));
              }}
            />
          ) : null
        }
      />

      {editor ? (
        <ProductEditor
          product={editor === "new" ? null : editor}
          onClose={() => setEditor(null)}
          onSaved={(saved) => {
            setNotice(`${editor === "new" ? "Đã tạo " : "Đã cập nhật "}${saved.name}.`);
            if (editor === "new") setSearch("");
            setRequest(editor === "new" ? { query: "", page: 1 } : { ...request });
            setEditor(null);
          }}
        />
      ) : null}

      <Dialog
        open={Boolean(target)}
        onOpenChange={(open) => {
          if (!open && !saving) setTarget(null);
        }}
      >
        <DialogContent showCloseButton={!saving} className="p-6">
          <DialogHeader>
            <DialogTitle className="pr-5 text-h3">
              {hide ? "Ẩn bán" : "Xóa"} “{target?.name}”?
            </DialogTitle>
            <DialogDescription>
              {hide
                ? "Sản phẩm sẽ ngừng hiển thị trên cửa hàng. Các đơn đã mua vẫn giữ tên và giá khi đặt."
                : "Sản phẩm và các biến thể sẽ bị xóa vĩnh viễn. Nếu đã được sử dụng trong giao dịch, hệ thống sẽ ẩn bán để giữ lịch sử."}
            </DialogDescription>
          </DialogHeader>
          {actionError ? (
            <p role="alert" className="text-body-sm text-danger-600">
              {actionError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <StoreButton variant="secondary" disabled={saving} onClick={() => setTarget(null)}>
              Hủy
            </StoreButton>
            <StoreButton variant="danger" loading={saving} onClick={confirmAction}>
              {hide ? "Ẩn bán" : "Xóa sản phẩm"}
            </StoreButton>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
