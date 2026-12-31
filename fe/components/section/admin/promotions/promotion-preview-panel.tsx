"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Award,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  UserCheck,
  XCircle,
} from "lucide-react";
import { StoreButton } from "@/components/storefront/button";
import { adminApi } from "@/lib/api";
import { listProductVariants, previewAdminPromotions } from "@/lib/api/admin-commerce";
import {
  adminCustomerListPath,
  customerDisplayName,
  vipTierMeta,
  type AdminCustomerPage,
  type AdminCustomerSummary,
} from "@/lib/admin-customer";
import {
  buildPromotionPreviewPayload,
  notAppliedReasonLabel,
  promotionKindLabel,
  validatePromotionPreviewInput,
} from "@/lib/admin-promotion";
import { formatVnd } from "@/lib/format";
import type {
  AdminProduct,
  AdminPromotionKind,
  AdminPromotionPreviewResponse,
  AdminVariant,
} from "@/lib/types";
import { cn } from "@/lib/utils";

type PromotionPreviewPanelProps = {
  products: AdminProduct[];
};

type SimulatedCartRow = {
  variant_id: number;
  sku: string;
  product_name: string;
  unit_price_minor: number;
  option_summary: string;
  quantity: number;
};

const kindBadgeClasses: Record<AdminPromotionKind, string> = {
  sale: "bg-brand-50 text-brand-700",
  combo: "bg-navy-50 text-navy-700",
  vip: "bg-warning-50 text-warning-600",
};

function summarizeVariant(variant: AdminVariant): string {
  if (variant.options && Object.keys(variant.options).length > 0) {
    return Object.entries(variant.options)
      .filter(([, value]) => Boolean(value?.trim()))
      .map(([key, value]) => `${key}: ${value}`)
      .join(" · ");
  }
  const parts = [variant.color, variant.size].filter((item): item is string => Boolean(item?.trim()));
  return parts.length > 0 ? parts.join(" · ") : "Tiêu chuẩn";
}

export function PromotionPreviewPanel({ products }: PromotionPreviewPanelProps) {
  const [customerQuery, setCustomerQuery] = useState("");
  const [customers, setCustomers] = useState<AdminCustomerSummary[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [customersError, setCustomersError] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [selectedCustomerRecord, setSelectedCustomerRecord] = useState<AdminCustomerSummary | null>(
    null,
  );

  const activeProducts = useMemo(
    () => products.filter((product) => product.is_active),
    [products],
  );
  const [selectedProductId, setSelectedProductId] = useState<number | null | undefined>(undefined);
  const effectiveProductId = useMemo(() => {
    if (selectedProductId === null) return null;
    if (
      selectedProductId !== undefined &&
      activeProducts.some((p) => p.id === selectedProductId)
    ) {
      return selectedProductId;
    }
    return activeProducts[0]?.id ?? null;
  }, [activeProducts, selectedProductId]);
  const [variants, setVariants] = useState<AdminVariant[]>([]);
  const [loadingVariants, setLoadingVariants] = useState(false);
  const [variantsError, setVariantsError] = useState("");
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [addQuantity, setAddQuantity] = useState("1");

  const [cartRows, setCartRows] = useState<SimulatedCartRow[]>([]);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState("");
  const [result, setResult] = useState<AdminPromotionPreviewResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingCustomers(true);
      setCustomersError("");
      try {
        const page = await adminApi.get<AdminCustomerPage>(
          adminCustomerListPath(customerQuery, 1, 30),
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        setCustomers(page.items);
        setSelectedCustomerId((prev) => {
          if (prev !== null) {
            const refreshed = page.items.find((item) => item.id === prev);
            if (refreshed) {
              setSelectedCustomerRecord(refreshed);
              return prev;
            }
            return prev;
          }
          const first = page.items[0] ?? null;
          if (first) setSelectedCustomerRecord(first);
          return first?.id ?? null;
        });
      } catch (cause) {
        if (!controller.signal.aborted) {
          setCustomersError(
            cause instanceof Error ? cause.message : "Không tải được danh sách khách hàng.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoadingCustomers(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [customerQuery]);

  useEffect(() => {
    if (effectiveProductId === null) return;
    const productId = effectiveProductId;
    const controller = new AbortController();
    async function loadVariants() {
      setLoadingVariants(true);
      setVariantsError("");
      try {
        const items = await listProductVariants(productId, controller.signal);
        if (controller.signal.aborted) return;
        const activeVariants = items.filter((item) => item.is_active);
        setVariants(activeVariants);
        setSelectedVariantId(activeVariants[0]?.id ?? null);
      } catch (cause) {
        if (!controller.signal.aborted) {
          setVariantsError(
            cause instanceof Error ? cause.message : "Không tải được SKU của sản phẩm.",
          );
          setVariants([]);
          setSelectedVariantId(null);
        }
      } finally {
        if (!controller.signal.aborted) setLoadingVariants(false);
      }
    }
    void loadVariants();
    return () => controller.abort();
  }, [effectiveProductId]);

  const selectedCustomer = useMemo(
    () =>
      customers.find((customer) => customer.id === selectedCustomerId) ??
      (selectedCustomerRecord?.id === selectedCustomerId ? selectedCustomerRecord : null),
    [customers, selectedCustomerId, selectedCustomerRecord],
  );

  const customerOptions = useMemo(() => {
    if (!selectedCustomer || customers.some((item) => item.id === selectedCustomer.id)) {
      return customers;
    }
    return [selectedCustomer, ...customers];
  }, [customers, selectedCustomer]);

  const selectedProduct = useMemo(
    () => activeProducts.find((product) => product.id === effectiveProductId) ?? null,
    [activeProducts, effectiveProductId],
  );

  function addSkuToCart() {
    if (selectedVariantId === null || !selectedProduct) return;
    const variant = variants.find((item) => item.id === selectedVariantId);
    if (!variant) return;
    const qty = Math.max(1, Math.min(10_000, Math.trunc(Number(addQuantity) || 1)));
    setCartRows((previous) => {
      const existingIndex = previous.findIndex((row) => row.variant_id === variant.id);
      if (existingIndex >= 0) {
        return previous.map((row, index) =>
          index === existingIndex
            ? { ...row, quantity: Math.min(10_000, row.quantity + qty) }
            : row,
        );
      }
      return [
        ...previous,
        {
          variant_id: variant.id,
          sku: variant.sku,
          product_name: selectedProduct.name,
          unit_price_minor: variant.unit_price_minor,
          option_summary: summarizeVariant(variant),
          quantity: qty,
        },
      ];
    });
    setRunError("");
    setResult(null);
  }

  function updateRowQuantity(variantId: number, raw: string) {
    const qty = Math.max(1, Math.min(10_000, Math.trunc(Number(raw) || 1)));
    setCartRows((previous) =>
      previous.map((row) => (row.variant_id === variantId ? { ...row, quantity: qty } : row)),
    );
    setResult(null);
  }

  function removeRow(variantId: number) {
    setCartRows((previous) => previous.filter((row) => row.variant_id !== variantId));
    setResult(null);
  }

  async function runPreview() {
    if (running) return;
    const items = cartRows.map((row) => ({
      variant_id: row.variant_id,
      quantity: row.quantity,
    }));
    const validationError = validatePromotionPreviewInput(selectedCustomerId, items);
    if (validationError) {
      setRunError(validationError);
      return;
    }

    setRunning(true);
    setRunError("");
    try {
      const response = await previewAdminPromotions(
        buildPromotionPreviewPayload(selectedCustomerId!, items),
      );
      setResult(response);
    } catch (cause) {
      setRunError(
        cause instanceof Error ? cause.message : "Không thể chạy mô phỏng ưu đãi từ máy chủ.",
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1.05fr_1fr]">
      <div className="space-y-4 rounded-2xl border border-border bg-bg p-5 shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-h3 font-semibold text-navy-900">
              <FlaskConical aria-hidden className="size-5 text-brand-600" />
              <span>Cấu hình giỏ hàng mô phỏng</span>
            </h2>
            <p className="mt-1 text-caption text-fg-muted">
              Gọi trực tiếp engine định giá checkout của hệ thống (POST /admin/promotions/preview)
              để kiểm tra ưu đãi tốt nhất giữa Sale, Combo và VIP theo SKU &amp; khách hàng thực tế.
            </p>
          </div>
        </div>

        {/* 1. Customer selector */}
        <div className="space-y-2 rounded-xl border border-border bg-bg-subtle/60 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-body-sm font-semibold text-navy-900">
              <UserCheck aria-hidden className="size-4 text-brand-600" />
              1. Chọn khách hàng
            </span>
            {selectedCustomer ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-warning-50 px-2.5 py-0.5 text-caption font-semibold text-warning-600">
                <Award aria-hidden className="size-3.5" />
                {vipTierMeta(selectedCustomer.vip_tier).label} ·{" "}
                {formatVnd(selectedCustomer.total_spent_minor)}
              </span>
            ) : null}
          </div>

          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted"
            />
            <input
              type="search"
              aria-label="Tìm khách hàng mô phỏng"
              placeholder="Tìm theo tên, email hoặc số điện thoại…"
              value={customerQuery}
              onChange={(event) => setCustomerQuery(event.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-bg pl-9 pr-3 text-body-sm text-fg placeholder:text-fg-muted focus-visible:outline-2 focus-visible:outline-brand-600"
            />
          </div>

          {customersError ? (
            <p role="alert" className="text-caption text-danger-600">
              {customersError}
            </p>
          ) : loadingCustomers ? (
            <div className="flex items-center gap-2 py-2 text-caption text-fg-muted">
              <Loader2 aria-hidden className="size-3.5 animate-spin" />
              <span>Đang tải danh sách khách hàng…</span>
            </div>
          ) : (
            <select
              aria-label="Khách hàng mô phỏng"
              value={selectedCustomerId ?? ""}
              onChange={(event) => {
                const nextId = event.target.value ? Number(event.target.value) : null;
                setSelectedCustomerId(nextId);
                setSelectedCustomerRecord(
                  nextId !== null
                    ? customerOptions.find((item) => item.id === nextId) ?? null
                    : null,
                );
                setResult(null);
              }}
              className="h-10 w-full rounded-lg border border-border bg-bg px-3 text-body-sm text-fg focus-visible:outline-2 focus-visible:outline-brand-600"
            >
              <option value="">-- Chọn khách hàng --</option>
              {customerOptions.map((customer) => {
                const tier = vipTierMeta(customer.vip_tier);
                return (
                  <option key={customer.id} value={customer.id}>
                    #{customer.id} · {customerDisplayName(customer)} ({tier.label} — đã mua{" "}
                    {formatVnd(customer.total_spent_minor)})
                  </option>
                );
              })}
            </select>
          )}
        </div>

        {/* 2. SKU picker */}
        <div className="space-y-3 rounded-xl border border-border bg-bg-subtle/60 p-3.5">
          <span className="flex items-center gap-1.5 text-body-sm font-semibold text-navy-900">
            <ShoppingCart aria-hidden className="size-4 text-brand-600" />
            2. Thêm SKU đang bán vào giỏ
          </span>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-caption font-medium text-fg-muted">Sản phẩm đang bán</span>
              <select
                value={effectiveProductId ?? ""}
                onChange={(event) => {
                  const nextId = event.target.value ? Number(event.target.value) : null;
                  setSelectedProductId(nextId);
                  if (nextId === null) {
                    setVariants([]);
                    setSelectedVariantId(null);
                    setVariantsError("");
                  }
                }}
                className="h-10 w-full rounded-lg border border-border bg-bg px-3 text-body-sm text-fg focus-visible:outline-2 focus-visible:outline-brand-600"
              >
                <option value="">-- Chọn sản phẩm --</option>
                {activeProducts.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-caption font-medium text-fg-muted">Biến thể / SKU</span>
              <select
                disabled={loadingVariants || variants.length === 0}
                value={selectedVariantId ?? ""}
                onChange={(event) =>
                  setSelectedVariantId(event.target.value ? Number(event.target.value) : null)
                }
                className="h-10 w-full rounded-lg border border-border bg-bg px-3 text-body-sm text-fg disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-brand-600"
              >
                {loadingVariants ? (
                  <option value="">Đang tải SKU…</option>
                ) : variants.length === 0 ? (
                  <option value="">Không có SKU đang bán</option>
                ) : (
                  variants.map((variant) => (
                    <option key={variant.id} value={variant.id}>
                      {variant.sku} · {summarizeVariant(variant)} ({formatVnd(variant.unit_price_minor)})
                    </option>
                  ))
                )}
              </select>
            </label>
          </div>

          {variantsError ? (
            <p role="alert" className="text-caption text-danger-600">
              {variantsError}
            </p>
          ) : null}

          <div className="flex flex-wrap items-end gap-2.5">
            <label className="w-28 space-y-1">
              <span className="text-caption font-medium text-fg-muted">Số lượng</span>
              <input
                type="number"
                min="1"
                max="10000"
                value={addQuantity}
                onChange={(event) => setAddQuantity(event.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-bg px-3 text-body-sm tabular-nums text-fg focus-visible:outline-2 focus-visible:outline-brand-600"
              />
            </label>
            <StoreButton
              type="button"
              variant="secondary"
              disabled={selectedVariantId === null || loadingVariants}
              onClick={addSkuToCart}
            >
              <Plus aria-hidden className="size-4" />
              Thêm SKU vào giỏ
            </StoreButton>
          </div>

          {cartRows.length > 0 ? (
            <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-bg">
              {cartRows.map((row) => (
                <div
                  key={row.variant_id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-body-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-navy-900">
                      <span className="font-mono text-caption text-brand-700">{row.sku}</span> ·{" "}
                      {row.product_name}
                    </p>
                    <p className="text-caption text-fg-muted">
                      {row.option_summary} · Đơn giá {formatVnd(row.unit_price_minor)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      max="10000"
                      aria-label={`Số lượng SKU ${row.sku}`}
                      value={row.quantity}
                      onChange={(event) => updateRowQuantity(row.variant_id, event.target.value)}
                      className="h-8 w-20 rounded-md border border-border bg-bg px-2 text-right text-caption tabular-nums text-fg"
                    />
                    <StoreButton
                      type="button"
                      variant="ghost"
                      className="size-8 px-0 text-danger-600 hover:bg-danger-50 hover:text-danger-600"
                      aria-label={`Bỏ SKU ${row.sku}`}
                      onClick={() => removeRow(row.variant_id)}
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </StoreButton>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-border bg-bg px-3 py-4 text-center text-caption text-fg-muted">
              Chưa có SKU nào trong giỏ mô phỏng. Chọn sản phẩm và nhấn &ldquo;Thêm SKU vào giỏ&rdquo;.
            </p>
          )}
        </div>

        {runError ? (
          <p role="alert" className="rounded-xl bg-danger-50 px-3.5 py-2.5 text-body-sm text-danger-600">
            {runError}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-2">
          {cartRows.length > 0 ? (
            <StoreButton
              type="button"
              variant="ghost"
              disabled={running}
              onClick={() => {
                setCartRows([]);
                setResult(null);
                setRunError("");
              }}
            >
              Xóa giỏ mẫu
            </StoreButton>
          ) : null}
          <StoreButton
            type="button"
            loading={running}
            disabled={selectedCustomerId === null || cartRows.length === 0}
            onClick={() => void runPreview()}
          >
            <FlaskConical aria-hidden className="size-4" />
            Chạy mô phỏng ưu đãi
          </StoreButton>
        </div>
      </div>

      {/* Right column: Server calculation result */}
      <div className="space-y-4 rounded-2xl border border-border bg-bg p-5 shadow-xs">
        <h2 className="text-h3 font-semibold text-navy-900">Kết quả định giá từ hệ thống</h2>

        {!result ? (
          <div className="grid justify-items-center gap-2 rounded-xl border border-dashed border-border bg-bg-subtle/40 px-4 py-12 text-center">
            <FlaskConical aria-hidden className="size-8 text-fg-muted" />
            <p className="font-medium text-navy-900">Chưa có kết quả mô phỏng</p>
            <p className="max-w-sm text-caption text-fg-muted">
              Chọn khách hàng và ít nhất 1 SKU đang bán bên trái, sau đó nhấn &ldquo;Chạy mô phỏng
              ưu đãi&rdquo; để xem chính xác chương trình nào thắng và lý do các chương trình khác
              không được áp dụng.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-xl border border-border bg-bg-subtle p-3">
                <dt className="text-caption text-fg-muted">Tạm tính gốc</dt>
                <dd className="mt-1 text-body font-semibold tabular-nums text-navy-900">
                  {formatVnd(result.subtotal_minor)}
                </dd>
              </div>
              <div className="rounded-xl border border-border bg-success-50/70 p-3">
                <dt className="text-caption text-success-600">Giảm giá áp dụng</dt>
                <dd className="mt-1 text-body font-semibold tabular-nums text-success-600">
                  -{formatVnd(result.discount_minor)}
                </dd>
              </div>
              <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-3">
                <dt className="text-caption text-brand-700">Thanh toán dự kiến</dt>
                <dd className="mt-1 text-body font-bold tabular-nums text-brand-700">
                  {formatVnd(result.total_minor)}
                </dd>
              </div>
            </dl>

            <div className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-body-sm font-semibold text-navy-900">
                <CheckCircle2 aria-hidden className="size-4 text-success-600" />
                <span>Ưu đãi được chọn áp dụng ({result.discounts.length})</span>
              </h3>
              {result.discounts.length === 0 ? (
                <p className="rounded-xl border border-border bg-bg-subtle px-3.5 py-3 text-caption text-fg-muted">
                  Không có ưu đãi nào đủ điều kiện áp dụng cho giỏ hàng này.
                </p>
              ) : (
                <ul className="space-y-2">
                  {result.discounts.map((discount) => (
                    <li
                      key={discount.promotion_id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-success-500/30 bg-success-50/40 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold",
                              kindBadgeClasses[discount.promotion_kind],
                            )}
                          >
                            {promotionKindLabel(discount.promotion_kind)}
                          </span>
                          <span className="truncate font-semibold text-navy-900">
                            {discount.promotion_name}
                          </span>
                        </div>
                        <p className="mt-0.5 text-caption text-fg-muted">
                          Mã ưu đãi #{discount.promotion_id}
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold tabular-nums text-success-600">
                        -{formatVnd(discount.amount_minor)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-body-sm font-semibold text-navy-900">
                <XCircle aria-hidden className="size-4 text-fg-muted" />
                <span>Ưu đãi đang chạy khác không áp dụng ({result.not_applied.length})</span>
              </h3>
              {result.not_applied.length === 0 ? (
                <p className="rounded-xl border border-border bg-bg-subtle px-3.5 py-3 text-caption text-fg-muted">
                  Không còn chương trình ưu đãi đang hoạt động nào khác bị loại trừ.
                </p>
              ) : (
                <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                  {result.not_applied.map((item) => (
                    <li
                      key={item.promotion_id}
                      className="flex flex-wrap items-center justify-between gap-2 bg-bg px-3.5 py-2.5 text-caption"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold",
                              kindBadgeClasses[item.promotion_kind],
                            )}
                          >
                            {promotionKindLabel(item.promotion_kind)}
                          </span>
                          <span className="truncate font-medium text-fg">
                            {item.promotion_name}
                          </span>
                        </div>
                      </div>
                      <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-fg-muted">
                        {notAppliedReasonLabel(item.reason)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
