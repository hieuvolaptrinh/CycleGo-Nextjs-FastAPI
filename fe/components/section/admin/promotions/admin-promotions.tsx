"use client";

import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Search, TicketPercent, Trash2 } from "lucide-react";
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
import { AdminHeading } from "../layout/admin-heading";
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
  upcoming: "bg-brand-50 text-warning-600",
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

export function AdminPromotions() {
  const [tab, setTab] = useState<AdminPromotionKind>("sale");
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

  const activeItems = tab === "sale" ? sales : combos;
  const now = useMemo(() => new Date(loadedAt), [loadedAt]);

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

  function switchTab(nextTab: AdminPromotionKind) {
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

  const deleteKindLabel = deleteTarget?.kind === "combo" ? "combo" : "đợt sale";

  return (
    <>
      <AdminHeading
        title="Ưu đãi"
        description="Quản lý đợt sale theo thời gian và combo xe đạp kèm phụ kiện, xem trước mức giảm trước khi phát hành."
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
          ) : (
            <StoreButton
              disabled={loading || !canCreateCombo}
              onClick={() => {
                setNotice("");
                setComboEditor("new");
              }}
            >
              <Plus aria-hidden /> Tạo combo
            </StoreButton>
          )
        }
      />

      <div role="tablist" aria-label="Loại ưu đãi" className="mb-4 flex gap-2 border-b border-border">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "sale"}
          onClick={() => switchTab("sale")}
          className={`inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-body-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
            tab === "sale"
              ? "border-brand-600 text-fg"
              : "border-transparent text-fg-muted hover:text-fg"
          }`}
        >
          <span>Sale theo đợt</span>
          <span className="rounded-sm bg-navy-50 px-1.5 py-0.5 text-caption tabular-nums text-navy-700">
            {sales.length}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "combo"}
          onClick={() => switchTab("combo")}
          className={`inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-body-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
            tab === "combo"
              ? "border-brand-600 text-fg"
              : "border-transparent text-fg-muted hover:text-fg"
          }`}
        >
          <span>Combo ưu đãi</span>
          <span className="rounded-sm bg-navy-50 px-1.5 py-0.5 text-caption tabular-nums text-navy-700">
            {combos.length}
          </span>
        </button>
      </div>

      {notice && (
        <p role="status" className="mb-4 rounded-md bg-success-50 px-4 py-3 text-body-sm text-success-600">
          {notice}
        </p>
      )}

      <section
        aria-label={tab === "sale" ? "Danh sách đợt sale" : "Danh sách combo ưu đãi"}
        className="min-w-0 overflow-hidden rounded-xl border border-border bg-bg"
      >
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo trạng thái">
            {FILTER_OPTIONS.map((option) => {
              const selected = statusFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setStatusFilter(option.value)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-caption font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                    selected
                      ? "bg-brand-600 text-neutral-0"
                      : "bg-navy-50 text-navy-700 hover:bg-navy-100"
                  }`}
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
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted"
            />
            <input
              type="search"
              maxLength={100}
              placeholder={
                tab === "sale" ? "Tìm tên đợt hoặc sản phẩm…" : "Tìm tên combo, xe hoặc phụ kiện…"
              }
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-11 w-full rounded-sm border border-border bg-bg pl-9 pr-3 text-body-sm text-fg placeholder:text-fg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            />
          </label>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 bg-danger-50 px-4 py-3 text-body-sm text-danger-600"
          >
            <span>{error}</span>
            <StoreButton
              variant="ghost"
              size="sm"
              onClick={() => setAttempt((value) => value + 1)}
            >
              Thử lại
            </StoreButton>
          </div>
        )}

        {loading ? (
          <p role="status" className="px-4 py-6 text-body-sm text-fg-muted">
            {tab === "sale" ? "Đang tải danh sách đợt sale…" : "Đang tải danh sách combo ưu đãi…"}
          </p>
        ) : visiblePromotions.length === 0 ? (
          <div className="grid justify-items-center gap-2 px-4 py-12 text-center">
            <TicketPercent aria-hidden className="size-7 text-fg-muted" />
            <h2 className="font-semibold text-fg">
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
        ) : tab === "sale" ? (
          <div className="h-[calc(100dvh-17rem)] overflow-auto">
            <table className="w-full text-left text-body-sm">
              <thead className="sticky top-0 z-10 border-b border-border bg-bg-subtle text-caption text-fg-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5">Đợt sale &amp; sản phẩm áp dụng</th>
                  <th scope="col" className="px-4 py-2.5 text-right">Mức giảm</th>
                  <th scope="col" className="hidden px-4 py-2.5 md:table-cell">Hiệu lực</th>
                  <th scope="col" className="pl-14 pr-4 py-2.5 text-left">Trạng thái</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visiblePromotions.map((promotion) => {
                  const status = computePromotionStatus(promotion, now);
                  const productNames = promotion.product_ids.map(
                    (id) => productNameById.get(id) ?? `SP #${id}`,
                  );
                  const summaryNames = summarizeNames(productNames, "Chưa chọn sản phẩm");

                  return (
                    <tr key={promotion.id} className="min-h-11 hover:bg-bg-subtle">
                      <th scope="row" className="px-4 py-2.5 text-left font-medium text-fg">
                        <div>{promotion.name}</div>
                        <div className="text-caption font-normal text-fg-muted">
                          {summaryNames}
                        </div>
                        <div className="mt-0.5 text-caption font-normal tabular-nums text-fg-muted md:hidden">
                          {formatWindowDate(promotion.starts_at)} →{" "}
                          {formatWindowDate(promotion.ends_at)}
                        </div>
                      </th>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        <span className="inline-flex h-6 items-center rounded-sm bg-accent-600 px-2 text-caption text-neutral-0">
                          -{formatDiscountPercent(promotion.discount_value)}
                        </span>
                      </td>
                      <td className="hidden px-4 py-2.5 text-caption tabular-nums text-fg-muted md:table-cell">
                        <div>{formatWindowDate(promotion.starts_at)}</div>
                        <div>→ {formatWindowDate(promotion.ends_at)}</div>
                      </td>
                      <td className="pl-14 pr-4 py-2.5">
                        <span
                          className={`inline-flex h-6 items-center rounded-sm px-2 text-caption whitespace-nowrap ${statusClasses[status]}`}
                        >
                          {promotionStatusLabel(status)}
                        </span>
                      </td>
                      <td className="px-2 py-1">
                        <div className="flex justify-end">
                          <StoreButton
                            variant="ghost"
                            className="size-11 px-0"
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
                            className="size-11 px-0 text-danger-600"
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="h-[calc(100dvh-17rem)] overflow-auto">
            <table className="w-full text-left text-body-sm">
              <thead className="sticky top-0 z-10 border-b border-border bg-bg-subtle text-caption text-fg-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5">Tên combo</th>
                  <th scope="col" className="px-4 py-2.5">Xe chính</th>
                  <th scope="col" className="hidden px-4 py-2.5 sm:table-cell">Phụ kiện kèm theo</th>
                  <th scope="col" className="px-4 py-2.5 text-right">Mức giảm</th>
                  <th scope="col" className="hidden px-4 py-2.5 md:table-cell">Hiệu lực</th>
                  <th scope="col" className="pl-14 pr-4 py-2.5 text-left">Trạng thái</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visiblePromotions.map((promotion) => {
                  const status = computePromotionStatus(promotion, now);
                  const { bicycles, accessories, unknownIds } = splitComboProducts(
                    promotion.product_ids,
                    productById,
                  );
                  const bikeLabel = summarizeNames(
                    bicycles.map((item) => item.name),
                    "Chưa gán xe chính",
                  );
                  const accessoryLabels = [
                    ...accessories.map((item) => item.name),
                    ...unknownIds.map((id) => `SP #${id}`),
                  ];
                  const accessorySummary = summarizeNames(accessoryLabels, "Chưa gán phụ kiện");

                  return (
                    <tr key={promotion.id} className="min-h-11 hover:bg-bg-subtle">
                      <th scope="row" className="px-4 py-2.5 text-left font-medium text-fg">
                        <div>{promotion.name}</div>
                        <div className="mt-0.5 text-caption font-normal text-fg-muted sm:hidden">
                          Phụ kiện: {accessorySummary}
                        </div>
                        <div className="mt-0.5 text-caption font-normal tabular-nums text-fg-muted md:hidden">
                          {formatWindowDate(promotion.starts_at)} →{" "}
                          {formatWindowDate(promotion.ends_at)}
                        </div>
                      </th>
                      <td className="px-4 py-2.5 text-fg">{bikeLabel}</td>
                      <td className="hidden px-4 py-2.5 text-fg-muted sm:table-cell">
                        {accessorySummary}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        <span className="inline-flex h-6 items-center rounded-sm bg-accent-600 px-2 text-caption whitespace-nowrap text-neutral-0">
                          -{formatVnd(promotion.discount_value)}
                        </span>
                      </td>
                      <td className="hidden px-4 py-2.5 text-caption tabular-nums text-fg-muted md:table-cell">
                        <div>{formatWindowDate(promotion.starts_at)}</div>
                        <div>→ {formatWindowDate(promotion.ends_at)}</div>
                      </td>
                      <td className="pl-14 pr-4 py-2.5">
                        <span
                          className={`inline-flex h-6 items-center rounded-sm px-2 text-caption whitespace-nowrap ${statusClasses[status]}`}
                        >
                          {promotionStatusLabel(status)}
                        </span>
                      </td>
                      <td className="px-2 py-1">
                        <div className="flex justify-end">
                          <StoreButton
                            variant="ghost"
                            className="size-11 px-0"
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
                            className="size-11 px-0 text-danger-600"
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {saleEditor && (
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
      )}

      {comboEditor && (
        <ComboPromotionEditor
          promotion={comboEditor === "new" ? null : comboEditor}
          products={products}
          onClose={() => setComboEditor(null)}
          onSaved={(saved, created) => {
            setNotice(
              created
                ? `Đã tạo combo “${saved.name}”.`
                : `Đã cập nhật combo “${saved.name}”.`,
            );
            setComboEditor(null);
            setAttempt((value) => value + 1);
          }}
        />
      )}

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
          {deleteError && (
            <p role="alert" className="text-body-sm text-danger-600">
              {deleteError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <StoreButton
              variant="secondary"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Hủy
            </StoreButton>
            <StoreButton
              variant="danger"
              loading={deleting}
              onClick={() => void confirmDelete()}
            >
              Xóa {deleteKindLabel}
            </StoreButton>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
