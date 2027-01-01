"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Award, Search } from "lucide-react";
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
import type { AdminVipTierRecord } from "@/lib/api/admin-commerce";
import {
  calculateVipPreview,
  formatDiscountPercent,
  parseVipDiscountValue,
  pruneVariantIdsForProducts,
  validateVipDraft,
  vipCreatePayload,
  vipDraft,
  vipFieldErrors,
  vipUpdatePayload,
  type VipDraft,
  type VipErrors,
} from "@/lib/admin-promotion";
import { formatVnd } from "@/lib/format";
import type { AdminProduct, AdminPromotion, AdminVariant } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PromotionSkuSelector } from "./promotion-sku-selector";

type VipPromotionEditorProps = {
  promotion: AdminPromotion | null;
  vipTiers: AdminVipTierRecord[];
  products: AdminProduct[];
  onClose: () => void;
  onSaved: (promotion: AdminPromotion, created: boolean) => void;
};

export function VipPromotionEditor({
  promotion,
  vipTiers,
  products,
  onClose,
  onSaved,
}: VipPromotionEditorProps) {
  const defaultTierId = vipTiers[0]?.id ?? null;
  const [draft, setDraft] = useState<VipDraft>(() => vipDraft(promotion, defaultTierId));
  const [productQuery, setProductQuery] = useState("");
  const [sampleSubtotalInput, setSampleSubtotalInput] = useState("5000000");
  const [variantsByProduct, setVariantsByProduct] = useState<Record<number, AdminVariant[]>>({});
  const [errors, setErrors] = useState<VipErrors>({});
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

  const selectedTier = useMemo(
    () => vipTiers.find((tier) => tier.id === draft.vip_tier_id) ?? null,
    [vipTiers, draft.vip_tier_id],
  );

  const parsedDiscountValue = parseVipDiscountValue(draft.discount_type, draft.discount_value_input);
  const sampleSubtotalMinor = useMemo(() => {
    const normalized = sampleSubtotalInput.trim();
    if (!/^\d+$/.test(normalized)) return 0;
    return Number(normalized);
  }, [sampleSubtotalInput]);

  const preview =
    parsedDiscountValue !== null && sampleSubtotalMinor > 0
      ? calculateVipPreview(sampleSubtotalMinor, draft.discount_type, parsedDiscountValue)
      : null;

  function toggleProduct(productId: number) {
    setDraft((previous) => {
      const exists = previous.product_ids.includes(productId);
      const nextProductIds = exists
        ? previous.product_ids.filter((id) => id !== productId)
        : [...previous.product_ids, productId];
      const nextVariantIds = pruneVariantIdsForProducts(
        previous.variant_ids,
        nextProductIds,
        variantProductById,
      );
      return {
        ...previous,
        product_ids: nextProductIds,
        variant_ids: nextVariantIds,
      };
    });
    setErrors((previous) => ({ ...previous, product_ids: undefined, variant_ids: undefined }));
    setMessage("");
  }

  function focusFirstError(form: HTMLFormElement, nextErrors: VipErrors) {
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
    const nextErrors = validateVipDraft(draft, {
      isEditing,
      originalEndsAt: promotion?.ends_at ?? undefined,
    });
    setMessage("");
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      focusFirstError(form, nextErrors);
      return;
    }

    const payload = promotion ? vipUpdatePayload(draft, promotion) : vipCreatePayload(draft);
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
      setMessage(cause instanceof Error ? cause.message : "Không thể lưu ưu đãi VIP.");
      if (cause instanceof ApiRequestError && cause.errors?.length) {
        const mapped = vipFieldErrors(cause.errors);
        if (Object.keys(mapped).length > 0) {
          setErrors(mapped);
          focusFirstError(form, mapped);
        }
      }
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent
        showCloseButton={!saving}
        style={{
          width: "min(46rem, calc(100vw - 2rem))",
          maxHeight: "min(88dvh, 44rem)",
          display: "flex",
        }}
        className="flex flex-col gap-0 overflow-clip bg-bg p-0 text-fg sm:max-w-none"
      >
        <DialogHeader className="shrink-0 border-b border-border px-5 py-3">
          <DialogTitle className="flex items-center gap-2 pr-6 text-h3">
            <Award aria-hidden className="size-5 text-brand-600" />
            <span>{isEditing ? "Sửa ưu đãi VIP" : "Tạo ưu đãi VIP"}</span>
          </DialogTitle>
          <DialogDescription>
            Tự động áp dụng cho khách đạt ngưỡng chi tiêu của hạng VIP tương ứng. Có thể áp dụng
            toàn bộ cửa hàng hoặc giới hạn theo sản phẩm và SKU cụ thể.
          </DialogDescription>
        </DialogHeader>

        <form noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
            <fieldset disabled={saving} className="grid gap-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
                <StoreField
                  label="Tên ưu đãi VIP"
                  htmlFor="vip-name"
                  required
                  error={errors.name}
                  errorId="vip-error-name"
                >
                  <input
                    id="vip-name"
                    name="name"
                    required
                    maxLength={120}
                    value={draft.name}
                    aria-invalid={!!errors.name}
                    aria-describedby={errors.name ? "vip-error-name" : undefined}
                    placeholder="VD: Đặc quyền hạng GOLD giảm 8%"
                    onChange={(event) => {
                      setDraft((previous) => ({ ...previous, name: event.target.value }));
                      setErrors((previous) => ({ ...previous, name: undefined }));
                    }}
                    className={storeInputClasses}
                  />
                </StoreField>

                <StoreField
                  label="Hạng VIP yêu cầu"
                  htmlFor="vip-tier"
                  required
                  error={errors.vip_tier_id}
                  errorId="vip-error-tier"
                  hint={
                    selectedTier
                      ? `Ngưỡng chi tiêu: ${formatVnd(selectedTier.min_completed_spend_minor)}`
                      : "Chọn hạng VIP"
                  }
                >
                  <select
                    id="vip-tier"
                    name="vip_tier_id"
                    value={draft.vip_tier_id ?? ""}
                    aria-invalid={!!errors.vip_tier_id}
                    aria-describedby={errors.vip_tier_id ? "vip-error-tier" : undefined}
                    onChange={(event) => {
                      const nextId = event.target.value ? Number(event.target.value) : null;
                      setDraft((previous) => ({ ...previous, vip_tier_id: nextId }));
                      setErrors((previous) => ({ ...previous, vip_tier_id: undefined }));
                    }}
                    className={storeInputClasses}
                  >
                    <option value="">-- Chọn hạng VIP --</option>
                    {vipTiers.map((tier) => (
                      <option key={tier.id} value={tier.id}>
                        {tier.code} (≥ {formatVnd(tier.min_completed_spend_minor)})
                      </option>
                    ))}
                  </select>
                </StoreField>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="block text-body-sm font-medium text-fg-muted">
                    Kiểu giảm giá
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isEditing || saving}
                      aria-pressed={draft.discount_type === "percent"}
                      onClick={() => {
                        setDraft((previous) => ({
                          ...previous,
                          discount_type: "percent",
                          discount_value_input: "5",
                        }));
                        setErrors((previous) => ({ ...previous, discount_value_input: undefined }));
                      }}
                      className={cn(
                        "h-10 rounded-md border px-3 text-body-sm font-medium transition-colors disabled:opacity-60",
                        draft.discount_type === "percent"
                          ? "border-brand-600 bg-brand-50 text-brand-700"
                          : "border-border bg-bg text-fg hover:bg-bg-subtle",
                      )}
                    >
                      Theo phần trăm (%)
                    </button>
                    <button
                      type="button"
                      disabled={isEditing || saving}
                      aria-pressed={draft.discount_type === "fixed"}
                      onClick={() => {
                        setDraft((previous) => ({
                          ...previous,
                          discount_type: "fixed",
                          discount_value_input: "200000",
                        }));
                        setErrors((previous) => ({ ...previous, discount_value_input: undefined }));
                      }}
                      className={cn(
                        "h-10 rounded-md border px-3 text-body-sm font-medium transition-colors disabled:opacity-60",
                        draft.discount_type === "fixed"
                          ? "border-brand-600 bg-brand-50 text-brand-700"
                          : "border-border bg-bg text-fg hover:bg-bg-subtle",
                      )}
                    >
                      Số tiền cố định (VND)
                    </button>
                  </div>
                  {isEditing ? (
                    <p className="text-caption text-fg-muted">
                      Kiểu giảm giá được cố định sau khi tạo ưu đãi.
                    </p>
                  ) : null}
                </div>

                <StoreField
                  label={
                    draft.discount_type === "percent"
                      ? "Mức giảm (%)"
                      : "Mức giảm cố định (VND)"
                  }
                  htmlFor="vip-discount_value_input"
                  required
                  error={errors.discount_value_input}
                  errorId="vip-error-discount"
                  hint={
                    parsedDiscountValue !== null
                      ? draft.discount_type === "percent"
                        ? `Giảm ${formatDiscountPercent(parsedDiscountValue)}`
                        : `Giảm ${formatVnd(parsedDiscountValue)}`
                      : draft.discount_type === "percent"
                        ? "Nhập từ 0,01% đến 100%"
                        : "Số nguyên VND ≥ 1"
                  }
                >
                  <input
                    id="vip-discount_value_input"
                    name="discount_value_input"
                    required
                    type="number"
                    min={draft.discount_type === "percent" ? "0.01" : "1"}
                    max={draft.discount_type === "percent" ? "100" : undefined}
                    step={draft.discount_type === "percent" ? "0.01" : "1000"}
                    inputMode={draft.discount_type === "percent" ? "decimal" : "numeric"}
                    value={draft.discount_value_input}
                    aria-invalid={!!errors.discount_value_input}
                    aria-describedby={
                      errors.discount_value_input ? "vip-error-discount" : undefined
                    }
                    onChange={(event) => {
                      setDraft((previous) => ({
                        ...previous,
                        discount_value_input: event.target.value,
                      }));
                      setErrors((previous) => ({ ...previous, discount_value_input: undefined }));
                    }}
                    className={`${storeInputClasses} tabular-nums`}
                  />
                </StoreField>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <StoreField
                  label="Thời gian bắt đầu"
                  htmlFor="vip-starts_at"
                  required
                  error={errors.starts_at}
                  errorId="vip-error-starts_at"
                >
                  <input
                    id="vip-starts_at"
                    name="starts_at"
                    required
                    type="datetime-local"
                    value={draft.starts_at}
                    aria-invalid={!!errors.starts_at}
                    aria-describedby={errors.starts_at ? "vip-error-starts_at" : undefined}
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
                  htmlFor="vip-ends_at"
                  required={!(isEditing && promotion?.ends_at === null)}
                  error={errors.ends_at}
                  errorId="vip-error-ends_at"
                  hint={
                    isEditing && promotion?.ends_at === null
                      ? "Đang không giới hạn ngày kết thúc (để trống nếu muốn giữ nguyên)."
                      : undefined
                  }
                >
                  <input
                    id="vip-ends_at"
                    name="ends_at"
                    required={!(isEditing && promotion?.ends_at === null)}
                    type="datetime-local"
                    value={draft.ends_at}
                    aria-invalid={!!errors.ends_at}
                    aria-describedby={errors.ends_at ? "vip-error-ends_at" : undefined}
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
                Kích hoạt ưu đãi VIP theo khung thời gian đã chọn
              </label>

              <div className="space-y-3 rounded-md border border-border p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-body-sm font-medium text-fg">Phạm vi áp dụng</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      aria-pressed={draft.scope_mode === "all"}
                      onClick={() => {
                        setDraft((previous) => ({
                          ...previous,
                          scope_mode: "all",
                          product_ids: [],
                          variant_ids: [],
                        }));
                        setErrors((previous) => ({
                          ...previous,
                          product_ids: undefined,
                          variant_ids: undefined,
                        }));
                      }}
                      className={cn(
                        "h-8 rounded-md px-3 text-caption font-medium transition-colors",
                        draft.scope_mode === "all"
                          ? "bg-brand-600 text-white"
                          : "bg-navy-50 text-navy-700 hover:bg-navy-100",
                      )}
                    >
                      Toàn bộ cửa hàng
                    </button>
                    <button
                      type="button"
                      aria-pressed={draft.scope_mode === "targeted"}
                      onClick={() =>
                        setDraft((previous) => ({ ...previous, scope_mode: "targeted" }))
                      }
                      className={cn(
                        "h-8 rounded-md px-3 text-caption font-medium transition-colors",
                        draft.scope_mode === "targeted"
                          ? "bg-brand-600 text-white"
                          : "bg-navy-50 text-navy-700 hover:bg-navy-100",
                      )}
                    >
                      Chọn sản phẩm / SKU cụ thể
                    </button>
                  </div>
                </div>

                {draft.scope_mode === "all" ? (
                  <p className="text-caption text-fg-muted">
                    Ưu đãi VIP sẽ áp dụng tự động trên toàn bộ giỏ hàng của khách hàng đạt hạng{" "}
                    <span className="font-semibold text-fg">{selectedTier?.code ?? "đã chọn"}</span>.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-caption font-medium text-fg-muted">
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
                          aria-label="Lọc sản phẩm áp dụng ưu đãi VIP"
                          placeholder="Lọc theo tên sản phẩm hoặc danh mục…"
                          value={productQuery}
                          onChange={(event) => setProductQuery(event.target.value)}
                          className="h-9 w-full rounded-sm border border-border bg-bg pl-8 pr-3 text-body-sm text-fg placeholder:text-fg-muted focus-visible:outline-2 focus-visible:outline-brand-600"
                        />
                      </div>
                      <div className="max-h-44 divide-y divide-border overflow-y-auto bg-bg">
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
                                className="flex min-h-10 cursor-pointer items-center justify-between gap-3 px-3 py-2 text-body-sm hover:bg-bg-subtle"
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

                    {errors.product_ids ? (
                      <p role="alert" className="text-caption text-danger-600">
                        {errors.product_ids}
                      </p>
                    ) : null}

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
                  </div>
                )}
              </div>

              <div className="rounded-md border border-border bg-bg-subtle p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-body-sm font-semibold text-fg">Ước tính giảm giá VIP</h3>
                  <label className="flex items-center gap-2 text-caption text-fg-muted">
                    <span>Đơn mẫu (VND)</span>
                    <input
                      type="number"
                      min="0"
                      step="100000"
                      inputMode="numeric"
                      value={sampleSubtotalInput}
                      onChange={(event) => setSampleSubtotalInput(event.target.value)}
                      className="h-8 w-36 rounded-sm border border-border bg-bg px-2 text-right tabular-nums text-fg focus-visible:outline-2 focus-visible:outline-brand-600"
                    />
                  </label>
                </div>

                {preview && parsedDiscountValue !== null ? (
                  <div className="mt-3 flex flex-wrap items-baseline gap-3">
                    <span className="text-price font-semibold tabular-nums text-accent-600">
                      {formatVnd(preview.finalMinor)}
                    </span>
                    <span className="text-body-sm tabular-nums text-fg-muted line-through">
                      {formatVnd(preview.subtotalMinor)}
                    </span>
                    <span className="inline-flex h-6 items-center rounded-sm bg-accent-600 px-2 text-caption tabular-nums text-neutral-0">
                      {draft.discount_type === "percent"
                        ? `-${formatDiscountPercent(parsedDiscountValue)}`
                        : `-${formatVnd(preview.discountMinor)}`}
                    </span>
                    <span className="text-caption tabular-nums text-fg-muted">
                      (Giảm {formatVnd(preview.discountMinor)})
                    </span>
                  </div>
                ) : (
                  <p className="mt-2 text-caption text-fg-muted">
                    Nhập mức giảm và giá trị đơn mẫu hợp lệ để ước tính. Để kiểm tra chính xác theo
                    khách hàng và SKU thực tế, hãy dùng tab Mô phỏng ưu đãi.
                  </p>
                )}
              </div>
            </fieldset>

            {message ? (
              <p
                role="alert"
                className="rounded-md bg-danger-50 px-3 py-2 text-body-sm text-danger-600"
              >
                {message}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 justify-end gap-2 border-t border-border bg-bg-subtle px-5 py-2.5">
            <StoreButton type="button" variant="secondary" size="sm" disabled={saving} onClick={onClose}>
              Hủy
            </StoreButton>
            <StoreButton type="submit" size="sm" loading={saving}>
              {isEditing ? "Lưu thay đổi" : "Tạo ưu đãi VIP"}
            </StoreButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
