"use client";

import { useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Award, CalendarClock, Flame, Layers, Pencil, Plus, Search, TicketPercent, Trash2 } from "lucide-react";
import { StoreButton } from "@/components/storefront/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { adminApi } from "@/lib/api";
import {
  computePromotionStatus,
  filterPromotions,
  formatDiscountPercent,
  promotionStatusLabel,
  splitComboProducts,
  type PromotionStatusFilter,
} from "@/lib/admin-promotion";
import { formatVnd } from "@/lib/format";
import type {
  AdminProduct,
  AdminProductsPage,
  AdminPromotion,
  AdminPromotionKind,
  AdminPromotionsPage,
  AdminPromotionStatus,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { AdminDataTable } from "../layout/admin-data-table";
import { AdminHeading, AdminKpiCard } from "../layout/admin-heading";
import { AdminVipTiersManager } from "../customers/admin-vip-tiers";
import { ComboPromotionEditor } from "./combo-promotion-editor";
import { SalePromotionEditor } from "./sale-promotion-editor";

const dateTimeFormat = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
});

function formatWindowDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : dateTimeFormat.format(date);
}

const statusClasses: Record<AdminPromotionStatus, string> = {
  active: "bg-success-50 text-success-600",
  upcoming: "bg-warning-50 text-warning-600",
  expired: "bg-neutral-100 text-fg-muted",
  inactive: "bg-neutral-100 text-fg-muted",
};

const FILTER_OPTIONS: Array<{ value: PromotionStatusFilter; label: string }> = [
  { value: "all", label: "Tất cả" },
  { value: "active", label: "Đang chạy" },
  { value: "upcoming", label: "Sắp tới" },
  { value: "expired", label: "Hết hạn" },
  { value: "inactive", label: "Tạm tắt" },
];

async function fetchPromotionsByKind(
  kind: AdminPromotionKind,
  signal: AbortSignal,
): Promise<AdminPromotion[]> {
  const first = await adminApi.get<AdminPromotionsPage>(
    `promotions?page=1&page_size=100&kind=${kind}`,
    { signal },
  );
  const items = [...first.items];
  const pages = Math.ceil(first.total / first.page_size);
  for (let page = 2; page <= pages; page++) {
    const next = await adminApi.get<AdminPromotionsPage>(
      `promotions?page=${page}&page_size=100&kind=${kind}`,
      { signal },
    );
    items.push(...next.items);
  }
  return items;
}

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

function summarizeNames(names: string[], emptyFallback: string): string {
  if (names.length === 0) return emptyFallback;
  if (names.length <= 2) return names.join(", ");
  return `${names.slice(0, 2).join(", ")} +${names.length - 2}`;
}

type PromotionTab = AdminPromotionKind | "vip";

export function AdminPromotions() {
  const [tab, setTab] = useState<PromotionTab>("sale");
  const [sales, setSales] = useState<AdminPromotion[]>([]);
  const [combos, setCombos] = useState<AdminPromotion[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [loadedAt, setLoadedAt] = useState(() => Date.now());

  const [statusFilter, setStatusFilter] = useState<PromotionStatusFilter>("all");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");

  const [saleEditor, setSaleEditor] = useState<AdminPromotion | "new" | null>(null);
  const [comboEditor, setComboEditor] = useState<AdminPromotion | "new" | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminPromotion | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [saleItems, comboItems, productItems] = await Promise.all([
          fetchPromotionsByKind("sale", controller.signal),
          fetchPromotionsByKind("combo", controller.signal),
          fetchAllProducts(controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setSales(saleItems);
        setCombos(comboItems);
        setProducts(productItems);
        setLoadedAt(Date.now());
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Không tải được danh sách ưu đãi.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  const productById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );

  const productNameById = useMemo(
    () => new Map(products.map((product) => [product.id, product.name])),
    [products],
  );

  const hasBicycle = useMemo(
    () => products.some((product) => product.product_type === "bicycle"),
    [products],
  );
  const hasAccessory = useMemo(
    () => products.some((product) => product.product_type === "accessory"),
    [products],
  );
  const canCreateCombo = hasBicycle && hasAccessory;

  const activeItems = useMemo(
    () => (tab === "sale" ? sales : tab === "combo" ? combos : []),
    [tab, sales, combos],
  );
  const now = useMemo(() => new Date(loadedAt), [loadedAt]);

  const allStats = useMemo(() => {
    const all = [...sales, ...combos];
    let running = 0;
    let upcoming = 0;
    for (const item of all) {
      const s = computePromotionStatus(item, now);
      if (s === "active") running += 1;
      if (s === "upcoming") upcoming += 1;
    }
    return { running, upcoming, saleCount: sales.length, comboCount: combos.length };
  }, [sales, combos, now]);

  const counts = useMemo(() => {
    const map: Record<PromotionStatusFilter, number> = {
      all: activeItems.length,
      active: 0,
      upcoming: 0,
      expired: 0,
      inactive: 0,
    };
    for (const item of activeItems) {
      map[computePromotionStatus(item, now)] += 1;
    }
    return map;
  }, [activeItems, now]);

  const visiblePromotions = useMemo(
    () => filterPromotions(activeItems, statusFilter, query, productNameById, now),
    [activeItems, statusFilter, query, productNameById, now],
  );

  function switchTab(nextTab: PromotionTab) {
    if (nextTab === tab) return;
    setTab(nextTab);
    setStatusFilter("all");
    setQuery("");
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError("");
    const kindLabel = deleteTarget.kind === "combo" ? "combo" : "đợt sale";
    try {
      await adminApi.delete(`promotions/${deleteTarget.id}`);
      setNotice(`Đã xóa ${kindLabel} “${deleteTarget.name}”.`);
      setDeleteTarget(null);
      setAttempt((value) => value + 1);
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : `Không thể xóa ${kindLabel}.`);
    } finally {
      setDeleting(false);
    }
  }

  const saleColumns = useMemo<ColumnDef<AdminPromotion, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Đợt sale & sản phẩm áp dụng",
        cell: ({ row }) => {
          const promotion = row.original;
          const productNames = promotion.product_ids.map(
            (id) => productNameById.get(id) ?? `SP #${id}`,
          );
          return (
            <div>
              <p className="font-semibold text-navy-900">{promotion.name}</p>
              <p className="text-caption text-fg-muted">
                {summarizeNames(productNames, "Chưa chọn sản phẩm")}
              </p>
            </div>
          );
        },
      },
      {
        accessorKey: "discount_value",
        header: "Mức giảm",
        meta: { headerClassName: "text-right", cellClassName: "text-right tabular-nums" },
        cell: ({ row }) => (
          <span className="inline-flex h-6 items-center rounded-full bg-brand-600 px-2.5 text-caption font-semibold text-white">
            -{formatDiscountPercent(row.original.discount_value)}
          </span>
        ),
      },
      {
        accessorKey: "starts_at",
        header: "Hiệu lực",
        meta: {
          headerClassName: "hidden md:table-cell",
          cellClassName: "hidden md:table-cell text-caption tabular-nums text-fg-muted",
        },
        cell: ({ row }) => (
          <div>
            <div>{formatWindowDate(row.original.starts_at)}</div>
            <div>→ {formatWindowDate(row.original.ends_at)}</div>
          </div>
        ),
      },
      {
        id: "status",
        accessorFn: (row) => computePromotionStatus(row, now),
        header: "Trạng thái",
        cell: ({ row }) => {
          const status = computePromotionStatus(row.original, now);
          return (
            <span
              className={cn(
                "inline-flex h-6 items-center rounded-full px-2.5 text-caption font-medium whitespace-nowrap",
                statusClasses[status],
              )}
            >
              {promotionStatusLabel(status)}
            </span>
          );
        },
      },
      {
        id: "actions",
        header: "Thao tác",
        enableSorting: false,
        enableHiding: false,
        meta: { headerClassName: "text-right", cellClassName: "text-right" },
        cell: ({ row }) => {
          const promotion = row.original;
          return (
            <div className="flex justify-end gap-1">
              <StoreButton
                variant="ghost"
                className="size-9 px-0"
                aria-label={`Sửa đợt sale ${promotion.name}`}
                title="Sửa đợt sale"
                onClick={() => {
                  setNotice("");
                  setSaleEditor(promotion);
                }}
              >
                <Pencil aria-hidden className="size-4" />
              </StoreButton>
              <StoreButton
                variant="ghost"
                className="size-9 px-0 text-danger-600 hover:bg-danger-50 hover:text-danger-600"
                aria-label={`Xóa đợt sale ${promotion.name}`}
                title="Xóa đợt sale"
                onClick={() => {
                  setDeleteError("");
                  setDeleteTarget(promotion);
                }}
              >
                <Trash2 aria-hidden className="size-4" />
              </StoreButton>
            </div>
          );
        },
      },
    ],
    [now, productNameById],
  );

  const comboColumns = useMemo<ColumnDef<AdminPromotion, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Tên combo",
        cell: ({ row }) => <p className="font-semibold text-navy-900">{row.original.name}</p>,
      },
      {
        id: "bike",
        header: "Xe chính",
        enableSorting: false,
        cell: ({ row }) => {
          const { bicycles } = splitComboProducts(row.original.product_ids, productById);
          return summarizeNames(
            bicycles.map((i) => i.name),
            "Chưa gán xe chính",
          );
        },
      },
      {
        id: "accessories",
        header: "Phụ kiện kèm theo",
        enableSorting: false,
        meta: {
          headerClassName: "hidden sm:table-cell",
          cellClassName: "hidden sm:table-cell text-fg-muted",
        },
        cell: ({ row }) => {
          const { accessories, unknownIds } = splitComboProducts(
            row.original.product_ids,
            productById,
          );
          return summarizeNames(
            [...accessories.map((i) => i.name), ...unknownIds.map((id) => `SP #${id}`)],
            "Chưa gán phụ kiện",
          );
        },
      },
      {
        accessorKey: "discount_value",
        header: "Mức giảm",
        meta: { headerClassName: "text-right", cellClassName: "text-right tabular-nums" },
        cell: ({ row }) => (
          <span className="inline-flex h-6 items-center rounded-full bg-brand-600 px-2.5 text-caption font-semibold whitespace-nowrap text-white">
            -{formatVnd(row.original.discount_value)}
          </span>
        ),
      },
      {
        accessorKey: "starts_at",
        header: "Hiệu lực",
        meta: {
          headerClassName: "hidden md:table-cell",
          cellClassName: "hidden md:table-cell text-caption tabular-nums text-fg-muted",
        },
        cell: ({ row }) => (
          <div>
            <div>{formatWindowDate(row.original.starts_at)}</div>
            <div>→ {formatWindowDate(row.original.ends_at)}</div>
          </div>
        ),
      },
      {
        id: "status",
        accessorFn: (row) => computePromotionStatus(row, now),
        header: "Trạng thái",
        cell: ({ row }) => {
          const status = computePromotionStatus(row.original, now);
          return (
            <span
              className={cn(
                "inline-flex h-6 items-center rounded-full px-2.5 text-caption font-medium whitespace-nowrap",
                statusClasses[status],
              )}
            >
              {promotionStatusLabel(status)}
            </span>
          );
        },
      },
      {
        id: "actions",
        header: "Thao tác",
        enableSorting: false,
        enableHiding: false,
        meta: { headerClassName: "text-right", cellClassName: "text-right" },
        cell: ({ row }) => {
          const promotion = row.original;
          return (
            <div className="flex justify-end gap-1">
              <StoreButton
                variant="ghost"
                className="size-9 px-0"
                aria-label={`Sửa combo ${promotion.name}`}
                title="Sửa combo"
                onClick={() => {
                  setNotice("");
                  setComboEditor(promotion);
                }}
              >
                <Pencil aria-hidden className="size-4" />
              </StoreButton>
              <StoreButton
                variant="ghost"
                className="size-9 px-0 text-danger-600 hover:bg-danger-50 hover:text-danger-600"
                aria-label={`Xóa combo ${promotion.name}`}
                title="Xóa combo"
                onClick={() => {
                  setDeleteError("");
                  setDeleteTarget(promotion);
                }}
              >
                <Trash2 aria-hidden className="size-4" />
              </StoreButton>
            </div>
          );
        },
      },
    ],
    [now, productById],
  );

  const deleteKindLabel = deleteTarget?.kind === "combo" ? "combo" : "đợt sale";

  return (
    <div className="space-y-5">
      <AdminHeading
        eyebrow="Bán hàng & Khách"
        title="Ưu đãi &amp; Khuyến mãi"
        description="Quản lý đợt sale theo thời gian và combo xe đạp kèm phụ kiện, theo dõi trạng thái hiệu lực và mức giảm."
        action={
          tab === "sale" ? (
            <StoreButton
              disabled={loading || products.length === 0}
              onClick={() => {
                setNotice("");
                setSaleEditor("new");
              }}
            >
              <Plus aria-hidden /> Tạo đợt sale
            </StoreButton>
          ) : tab === "combo" ? (
            <StoreButton
              disabled={loading || !canCreateCombo}
              onClick={() => {
                setNotice("");
                setComboEditor("new");
              }}
            >
              <Plus aria-hidden /> Tạo combo
            </StoreButton>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminKpiCard
          label="Chương trình đang chạy"
          value={loading ? "—" : allStats.running}
          icon={Flame}
          tone="success"
        />
        <AdminKpiCard
          label="Sắp diễn ra"
          value={loading ? "—" : allStats.upcoming}
          icon={CalendarClock}
          tone="warning"
        />
        <AdminKpiCard
          label="Tổng đợt sale"
          value={loading ? "—" : allStats.saleCount}
          icon={TicketPercent}
          tone="brand"
        />
        <AdminKpiCard
          label="Tổng combo ưu đãi"
          value={loading ? "—" : allStats.comboCount}
          icon={Layers}
          tone="navy"
        />
      </div>

      <div role="tablist" aria-label="Loại ưu đãi" className="flex gap-2 border-b border-border">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "sale"}
          onClick={() => switchTab("sale")}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-body-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-600",
            tab === "sale"
              ? "border-brand-600 text-navy-900"
              : "border-transparent text-fg-muted hover:text-fg",
          )}
        >
          <span>Sale theo đợt</span>
          <span className="rounded-full bg-navy-50 px-2 py-0.5 text-caption tabular-nums text-navy-700">
            {sales.length}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "combo"}
          onClick={() => switchTab("combo")}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-body-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-600",
            tab === "combo"
              ? "border-brand-600 text-navy-900"
              : "border-transparent text-fg-muted hover:text-fg",
          )}
        >
          <span>Combo ưu đãi</span>
          <span className="rounded-full bg-navy-50 px-2 py-0.5 text-caption tabular-nums text-navy-700">
            {combos.length}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "vip"}
          onClick={() => switchTab("vip")}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-body-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-600",
            tab === "vip"
              ? "border-brand-600 text-navy-900"
              : "border-transparent text-fg-muted hover:text-fg",
          )}
        >
          <Award aria-hidden className="size-4 text-brand-600" />
          <span>Hạng VIP</span>
        </button>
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
          <StoreButton variant="ghost" size="sm" onClick={() => setAttempt((value) => value + 1)}>
            Thử lại
          </StoreButton>
        </div>
      ) : null}

      {tab === "vip" ? (
        <AdminVipTiersManager />
      ) : (
      <AdminDataTable
        ariaLabel={tab === "sale" ? "Danh sách đợt sale" : "Danh sách combo ưu đãi"}
        data={visiblePromotions}
        columns={tab === "sale" ? saleColumns : comboColumns}
        loading={loading}
        showColumnToggle
        getRowId={(row) => String(row.id)}
        toolbar={
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo trạng thái">
              {FILTER_OPTIONS.map((option) => {
                const selected = statusFilter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setStatusFilter(option.value)}
                    className={cn(
                      "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-caption font-medium transition-colors",
                      selected
                        ? "bg-brand-600 text-white"
                        : "bg-navy-50 text-navy-700 hover:bg-navy-100",
                    )}
                  >
                    <span>{option.label}</span>
                    <span className="tabular-nums opacity-80">{counts[option.value]}</span>
                  </button>
                );
              })}
            </div>

            <label className="relative min-w-0 sm:w-64">
              <span className="sr-only">
                {tab === "sale" ? "Tìm đợt sale hoặc sản phẩm" : "Tìm combo, xe hoặc phụ kiện"}
              </span>
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
              />
              <input
                type="search"
                maxLength={100}
                placeholder={
                  tab === "sale"
                    ? "Tìm tên đợt hoặc sản phẩm…"
                    : "Tìm tên combo, xe hoặc phụ kiện…"
                }
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-bg pl-9 pr-3 text-body-sm text-fg placeholder:text-fg-muted focus-visible:outline-2 focus-visible:outline-brand-600"
              />
            </label>
          </div>
        }
        emptyState={
          <div className="grid justify-items-center gap-2 px-4 py-12 text-center">
            <TicketPercent aria-hidden className="size-8 text-fg-muted" />
            <h2 className="font-semibold text-navy-900">
              {activeItems.length === 0
                ? tab === "sale"
                  ? "Chưa có đợt sale nào"
                  : "Chưa có combo ưu đãi nào"
                : tab === "sale"
                  ? "Không có đợt sale phù hợp"
                  : "Không có combo phù hợp"}
            </h2>
            <p className="max-w-md text-body-sm text-fg-muted">
              {activeItems.length === 0
                ? tab === "sale"
                  ? "Tạo đợt sale đầu tiên để áp dụng giảm giá theo thời gian cho sản phẩm."
                  : canCreateCombo
                    ? "Tạo combo gồm 1 xe đạp chính và từ 1 phụ kiện kèm theo với mức giảm cố định."
                    : "Cần ít nhất 1 xe đạp và 1 phụ kiện trong danh mục sản phẩm để tạo combo."
                : "Thử đổi trạng thái lọc hoặc từ khóa tìm kiếm."}
            </p>
            {activeItems.length === 0 ? (
              tab === "sale" ? (
                <StoreButton
                  variant="secondary"
                  disabled={products.length === 0}
                  onClick={() => setSaleEditor("new")}
                >
                  Tạo đợt sale đầu tiên
                </StoreButton>
              ) : (
                <StoreButton
                  variant="secondary"
                  disabled={!canCreateCombo}
                  onClick={() => setComboEditor("new")}
                >
                  Tạo combo đầu tiên
                </StoreButton>
              )
            ) : (
              <StoreButton
                variant="secondary"
                onClick={() => {
                  setStatusFilter("all");
                  setQuery("");
                }}
              >
                Xóa bộ lọc
              </StoreButton>
            )}
          </div>
        }
      />
      )}

      {saleEditor ? (
        <SalePromotionEditor
          promotion={saleEditor === "new" ? null : saleEditor}
          products={products}
          onClose={() => setSaleEditor(null)}
          onSaved={(saved, created) => {
            setNotice(
              created
                ? `Đã tạo đợt sale “${saved.name}”.`
                : `Đã cập nhật đợt sale “${saved.name}”.`,
            );
            setSaleEditor(null);
            setAttempt((value) => value + 1);
          }}
        />
      ) : null}

      {comboEditor ? (
        <ComboPromotionEditor
          promotion={comboEditor === "new" ? null : comboEditor}
          products={products}
          onClose={() => setComboEditor(null)}
          onSaved={(saved, created) => {
            setNotice(
              created ? `Đã tạo combo “${saved.name}”.` : `Đã cập nhật combo “${saved.name}”.`,
            );
            setComboEditor(null);
            setAttempt((value) => value + 1);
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
              Xóa {deleteKindLabel} “{deleteTarget?.name}”?
            </DialogTitle>
            <DialogDescription>
              {deleteTarget?.kind === "combo"
                ? "Combo sẽ bị xóa khỏi hệ thống và ngừng áp dụng ngay lập tức. Nếu combo đã từng được áp dụng trên đơn hàng, hệ thống sẽ từ chối xóa để bảo toàn lịch sử."
                : "Đợt sale sẽ bị xóa khỏi hệ thống và sản phẩm sẽ quay về giá gốc ngay lập tức. Nếu đợt sale đã từng được áp dụng trên đơn hàng, hệ thống sẽ từ chối xóa để bảo toàn lịch sử."}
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
              Xóa {deleteKindLabel}
            </StoreButton>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
