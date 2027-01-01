"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import { StoreButton } from "@/components/storefront/button";
import { StoreField, storeInputClasses } from "@/components/storefront/form-field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { adminApi, ApiRequestError } from "@/lib/api";
import {
  calculateSalePreview,
  formatDiscountPercent,
  percentToBasisPoints,
  promotionFieldErrors,
  pruneVariantIdsForProducts,
  saleCreatePayload,
  saleDraft,
  saleUpdatePayload,
  validateSaleDraft,
  type SaleDraft,
  type SaleErrors,
} from "@/lib/admin-promotion";
import { formatVnd } from "@/lib/format";
import type { AdminProduct, AdminPromotion, AdminVariant } from "@/lib/types";
import { PromotionSkuSelector } from "./promotion-sku-selector";

type SalePromotionEditorProps = {
  promotion: AdminPromotion | null;
  products: AdminProduct[];
  onClose: () => void;
  onSaved: (promotion: AdminPromotion, created: boolean) => void;
};

export function SalePromotionEditor({
  promotion,
  products,
  onClose,
  onSaved,
}: SalePromotionEditorProps) {
  const [draft, setDraft] = useState<SaleDraft>(() => saleDraft(promotion));
  const [productQuery, setProductQuery] = useState("");
  const [previewProductId, setPreviewProductId] = useState<number | null>(
    promotion?.product_ids[0] ?? null,
  );
  const [variantsByProduct, setVariantsByProduct] = useState<Record<number, AdminVariant[]>>({});
  const [errors, setErrors] = useState<SaleErrors>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const isEditing = promotion !== null;

  const variantProductById = useMemo(() => {
    const map = new Map<number, number>();
    for (const [productIdStr, variants] of Object.entries(variantsByProduct)) {
      const pid = Number(productIdStr);
      for (const variant of variants) {
        map.set(variant.id, pid);
      }
    }
    return map;
  }, [variantsByProduct]);

  const filteredProducts = useMemo(() => {
    const keyword = productQuery.trim().toLowerCase();
    if (!keyword) return products;
    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(keyword) ||
        product.slug.toLowerCase().includes(keyword) ||
        product.category.name.toLowerCase().includes(keyword),
    );
  }, [products, productQuery]);

  const selectedProducts = useMemo(
    () => products.filter((product) => draft.product_ids.includes(product.id)),
    [products, draft.product_ids],
  );

  const activePreviewProduct = useMemo(() => {
    if (!selectedProducts.length) return null;
    return (
      selectedProducts.find((product) => product.id === previewProductId) ?? selectedProducts[0]
    );
  }, [selectedProducts, previewProductId]);

  const activePreviewVariant = useMemo(() => {
    if (!activePreviewProduct || draft.variant_ids.length === 0) return null;
    const productVariants = variantsByProduct[activePreviewProduct.id] ?? [];
    return productVariants.find((v) => draft.variant_ids.includes(v.id)) ?? null;
  }, [activePreviewProduct, draft.variant_ids, variantsByProduct]);

  const previewUnitPrice =
    activePreviewVariant?.unit_price_minor ?? activePreviewProduct?.min_price_minor ?? null;

  const discountBps = percentToBasisPoints(draft.discount_percent);
  const preview =
    activePreviewProduct && previewUnitPrice !== null && discountBps !== null
      ? calculateSalePreview(previewUnitPrice, discountBps)
      : null;

  function toggleProduct(productId: number) {
    setDraft((previous) => {
      const exists = previous.product_ids.includes(productId);
      const nextIds = exists
        ? previous.product_ids.filter((id) => id !== productId)
        : [...previous.product_ids, productId];
      const nextVariantIds = pruneVariantIdsForProducts(
        previous.variant_ids,
        nextIds,
        variantProductById,
      );
      return { ...previous, product_ids: nextIds, variant_ids: nextVariantIds };
    });
    setErrors((previous) => ({ ...previous, product_ids: undefined, variant_ids: undefined }));
    setMessage("");
  }

  function focusFirstError(form: HTMLFormElement, nextErrors: SaleErrors) {
    const firstKey = Object.keys(nextErrors)[0];
    if (!firstKey) return;
    const element = form.elements.namedItem(firstKey);
    if (element instanceof HTMLElement) {
      requestAnimationFrame(() => element.focus());
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const form = event.currentTarget;
    const nextErrors = validateSaleDraft(draft);
    setMessage("");
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      focusFirstError(form, nextErrors);
      return;
    }

    const payload = promotion ? saleUpdatePayload(draft, promotion) : saleCreatePayload(draft);
    if (promotion && Object.keys(payload).length === 0) {
      onClose();
      return;
    }

    setSaving(true);
    try {
      const saved = promotion
        ? await adminApi.patch<AdminPromotion>(`promotions/${promotion.id}`, payload)
        : await adminApi.post<AdminPromotion>("promotions", payload);
      onSaved(saved, !promotion);
    } catch (cause) {
      setSaving(false);
      setMessage(cause instanceof Error ? cause.message : "Không thể lưu đợt sale.");
      if (cause instanceof ApiRequestError && cause.errors?.length) {
        const mapped = promotionFieldErrors(cause.errors);
        if (Object.keys(mapped).length > 0) {
          setErrors(mapped);
          focusFirstError(form, mapped);
        }
      }
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent
        showCloseButton={!saving}
        style={{
          width: "min(44rem, calc(100vw - 2rem))",
          maxHeight: "min(88dvh, 44rem)",
          display: "flex",
        }}
        className="flex flex-col gap-0 overflow-clip bg-bg p-0 text-fg sm:max-w-none"
      >
        <DialogHeader className="shrink-0 border-b border-border px-5 py-4">
          <DialogTitle className="pr-6 text-h3">
            {isEditing ? "Sửa đợt sale" : "Tạo đợt sale theo đợt"}
          </DialogTitle>
          <DialogDescription>
            Cấu hình mức giảm theo phần trăm, khung thời gian hiệu lực và các sản phẩm áp dụng.
          </DialogDescription>
        </DialogHeader>

        <form noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
            <fieldset disabled={saving} className="grid gap-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
                <StoreField
                  label="Tên đợt sale"
                  htmlFor="sale-name"
                  required
                  error={errors.name}
                  errorId="sale-error-name"
                >
                  <input
                    id="sale-name"
                    name="name"
                    required
                    maxLength={120}
                    value={draft.name}
                    aria-invalid={!!errors.name}
                    aria-describedby={errors.name ? "sale-error-name" : undefined}
                    placeholder="VD: Sale cuối tuần Trail X1"
                    onChange={(event) => {
                      setDraft((previous) => ({ ...previous, name: event.target.value }));
                      setErrors((previous) => ({ ...previous, name: undefined }));
                    }}
                    className={storeInputClasses}
                  />
                </StoreField>

                <StoreField
                  label="Mức giảm (%)"
                  htmlFor="sale-discount_percent"
                  required
                  error={errors.discount_percent}
                  errorId="sale-error-discount_percent"
                  hint="Nhập từ 0,01% đến 100%"
                >
                  <input
                    id="sale-discount_percent"
                    name="discount_percent"
                    required
                    type="number"
                    min="0.01"
                    max="100"
                    step="0.01"
                    inputMode="decimal"
                    value={draft.discount_percent}
                    aria-invalid={!!errors.discount_percent}
                    aria-describedby={
                      errors.discount_percent ? "sale-error-discount_percent" : undefined
                    }
                    onChange={(event) => {
                      setDraft((previous) => ({
                        ...previous,
                        discount_percent: event.target.value,
                      }));
                      setErrors((previous) => ({ ...previous, discount_percent: undefined }));
                    }}
                    className={`${storeInputClasses} tabular-nums`}
                  />
                </StoreField>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <StoreField
                  label="Thời gian bắt đầu"
                  htmlFor="sale-starts_at"
                  required
                  error={errors.starts_at}
                  errorId="sale-error-starts_at"
                >
                  <input
                    id="sale-starts_at"
                    name="starts_at"
                    required
                    type="datetime-local"
                    value={draft.starts_at}
                    aria-invalid={!!errors.starts_at}
                    aria-describedby={errors.starts_at ? "sale-error-starts_at" : undefined}
                    onChange={(event) => {
                      setDraft((previous) => ({ ...previous, starts_at: event.target.value }));
                      setErrors((previous) => ({
                        ...previous,
                        starts_at: undefined,
                        ends_at: undefined,
                      }));
                    }}
                    className={`${storeInputClasses} tabular-nums`}
                  />
                </StoreField>

                <StoreField
                  label="Thời gian kết thúc"
                  htmlFor="sale-ends_at"
                  required
                  error={errors.ends_at}
                  errorId="sale-error-ends_at"
                >
                  <input
                    id="sale-ends_at"
                    name="ends_at"
                    required
                    type="datetime-local"
                    value={draft.ends_at}
                    aria-invalid={!!errors.ends_at}
                    aria-describedby={errors.ends_at ? "sale-error-ends_at" : undefined}
                    onChange={(event) => {
                      setDraft((previous) => ({ ...previous, ends_at: event.target.value }));
                      setErrors((previous) => ({ ...previous, ends_at: undefined }));
                    }}
                    className={`${storeInputClasses} tabular-nums`}
                  />
                </StoreField>
              </div>

              <label className="flex min-h-11 items-center gap-2.5 text-body-sm text-fg">
                <input
                  type="checkbox"
                  checked={draft.is_active}
                  onChange={(event) =>
                    setDraft((previous) => ({ ...previous, is_active: event.target.checked }))
                  }
                  className="size-4 accent-brand-600"
                />
                Kích hoạt đợt sale theo khung thời gian đã chọn
              </label>

              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-body-sm font-medium text-fg-muted">
                    Sản phẩm áp dụng <span className="text-danger-600">*</span>
                  </span>
                  <span className="text-caption tabular-nums text-fg-muted">
                    Đã chọn {draft.product_ids.length} sản phẩm
                  </span>
                </div>

                <div className="overflow-hidden rounded-md border border-border">
                  <div className="relative border-b border-border bg-bg-subtle p-2">
                    <Search
                      aria-hidden
                      className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-fg-muted"
                    />
                    <input
                      type="search"
                      aria-label="Lọc sản phẩm áp dụng"
                      placeholder="Lọc theo tên sản phẩm hoặc danh mục…"
                      value={productQuery}
                      onChange={(event) => setProductQuery(event.target.value)}
                      className="h-9 w-full rounded-sm border border-border bg-bg pl-8 pr-3 text-body-sm text-fg placeholder:text-fg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                    />
                  </div>
                  <div className="max-h-48 divide-y divide-border overflow-y-auto bg-bg">
                    {filteredProducts.length === 0 ? (
                      <p className="px-3 py-4 text-center text-body-sm text-fg-muted">
                        Không có sản phẩm phù hợp.
                      </p>
                    ) : (
                      filteredProducts.map((product) => {
                        const checked = draft.product_ids.includes(product.id);
                        return (
                          <label
                            key={product.id}
                            className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 py-2 text-body-sm hover:bg-bg-subtle"
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <input
                                type="checkbox"
                                name="product_ids"
                                checked={checked}
                                onChange={() => toggleProduct(product.id)}
                                className="size-4 shrink-0 accent-brand-600"
                              />
                              <span className="min-w-0">
                                <span className="block truncate font-medium text-fg">
                                  {product.name}
                                </span>
                                <span className="block text-caption text-fg-muted">
                                  {product.category.name}
                                </span>
                              </span>
                            </span>
                            <span className="shrink-0 text-caption font-medium tabular-nums text-fg-muted">
                              {product.min_price_minor !== null
                                ? formatVnd(product.min_price_minor)
                                : "Chưa có giá"}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
                {errors.product_ids && (
                  <p role="alert" className="mt-1 text-caption text-danger-600">
                    {errors.product_ids}
                  </p>
                )}
              </div>

              <PromotionSkuSelector
                selectedProductIds={draft.product_ids}
                products={products}
                selectedVariantIds={draft.variant_ids}
                onChange={(nextVariantIds) => {
                  setDraft((previous) => ({ ...previous, variant_ids: nextVariantIds }));
                  setErrors((previous) => ({ ...previous, variant_ids: undefined }));
                }}
                onVariantsChange={setVariantsByProduct}
                disabled={saving}
                error={errors.variant_ids}
              />

              {selectedProducts.length > 0 && (
                <div className="rounded-md border border-border bg-bg-subtle p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-body-sm font-semibold text-fg">
                      Xem trước giá sau giảm
                      {activePreviewVariant ? (
                        <span className="ml-2 font-mono text-caption font-normal text-fg-muted">
                          (SKU {activePreviewVariant.sku})
                        </span>
                      ) : null}
                    </h3>
                    {selectedProducts.length > 1 && (
                      <select
                        aria-label="Chọn sản phẩm xem trước"
                        value={activePreviewProduct?.id ?? ""}
                        onChange={(event) => setPreviewProductId(Number(event.target.value))}
                        className="h-9 rounded-sm border border-border bg-bg px-2.5 text-caption text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                      >
                        {selectedProducts.map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {preview && discountBps !== null ? (
                    <div className="mt-3 flex flex-wrap items-baseline gap-3">
                      <span className="text-price font-semibold tabular-nums text-accent-600">
                        {formatVnd(preview.finalMinor)}
                      </span>
                      <span className="text-body-sm tabular-nums text-fg-muted line-through">
                        {formatVnd(preview.originalMinor)}
                      </span>
                      <span className="inline-flex h-6 items-center rounded-sm bg-accent-600 px-2 text-caption tabular-nums text-neutral-0">
                        -{formatDiscountPercent(discountBps)}
                      </span>
                      <span className="text-caption tabular-nums text-fg-muted">
                        (Giảm {formatVnd(preview.discountMinor)})
                      </span>
                    </div>
                  ) : (
                    <p className="mt-2 text-caption text-fg-muted">
                      Nhập mức giảm hợp lệ và chọn sản phẩm có giá để xem trước.
                    </p>
                  )}
                  <p className="mt-2 text-caption text-fg-muted">
                    Giá ước tính phía trình duyệt; số tiền cuối cùng được hệ thống chốt tại bước thanh toán.
                  </p>
                </div>
              )}
            </fieldset>

            {message && (
              <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-body-sm text-danger-600">
                {message}
              </p>
            )}
          </div>

          <div className="flex shrink-0 justify-end gap-2 border-t border-border bg-bg-subtle px-5 py-3">
            <StoreButton type="button" variant="secondary" disabled={saving} onClick={onClose}>
              Hủy
            </StoreButton>
            <StoreButton type="submit" loading={saving}>
              {isEditing ? "Lưu thay đổi" : "Tạo đợt sale"}
            </StoreButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
