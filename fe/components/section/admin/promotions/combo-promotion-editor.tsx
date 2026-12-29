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
  MIN_COMBO_PRODUCTS,
  comboCreatePayload,
  comboDraft,
  comboFieldErrors,
  comboUpdatePayload,
  parseComboAmount,
  validateComboDraft,
  type ComboDraft,
  type ComboErrors,
} from "@/lib/admin-combo";
import { formatVnd } from "@/lib/format";
import type { AdminProduct, AdminPromotion } from "@/lib/types";

type ComboPromotionEditorProps = {
  promotion: AdminPromotion | null;
  products: AdminProduct[];
  onClose: () => void;
  onSaved: (promotion: AdminPromotion, created: boolean) => void;
};

export function ComboPromotionEditor({ promotion, products, onClose, onSaved }: ComboPromotionEditorProps) {
  const [draft, setDraft] = useState<ComboDraft>(() => comboDraft(promotion));
  const [productQuery, setProductQuery] = useState("");
  const [errors, setErrors] = useState<ComboErrors>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const isEditing = promotion !== null;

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

  const amount = parseComboAmount(draft.discount_amount);
  const originalTotal = selectedProducts.reduce((sum, product) => sum + (product.min_price_minor ?? 0), 0);
  const priced = selectedProducts.length > 0 && selectedProducts.every((product) => product.min_price_minor !== null);

  function toggleProduct(productId: number) {
    setDraft((previous) => ({
      ...previous,
      product_ids: previous.product_ids.includes(productId)
        ? previous.product_ids.filter((id) => id !== productId)
        : [...previous.product_ids, productId],
    }));
    setErrors((previous) => ({ ...previous, product_ids: undefined }));
    setMessage("");
  }

  function focusFirstError(form: HTMLFormElement, nextErrors: ComboErrors) {
    const firstKey = Object.keys(nextErrors)[0];
    if (!firstKey) return;
    const element = form.elements.namedItem(`combo-${firstKey}`) ?? form.elements.namedItem(firstKey);
    if (element instanceof HTMLElement) requestAnimationFrame(() => element.focus());
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const form = event.currentTarget;
    const nextErrors = validateComboDraft(draft);
    setMessage("");
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      focusFirstError(form, nextErrors);
      return;
    }

    const payload = promotion ? comboUpdatePayload(draft, promotion) : comboCreatePayload(draft);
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
      setMessage(cause instanceof Error ? cause.message : "Không thể lưu combo.");
      if (cause instanceof ApiRequestError && cause.errors?.length) {
        const mapped = comboFieldErrors(cause.errors);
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
        style={{ width: "min(44rem, calc(100vw - 2rem))" }}
        className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden bg-bg p-0 text-fg sm:max-w-none"
      >
        <DialogHeader className="shrink-0 border-b border-border px-5 py-4">
          <DialogTitle className="pr-6 text-h3">{isEditing ? "Sửa combo" : "Tạo combo ưu đãi"}</DialogTitle>
          <DialogDescription>
            Giảm một số tiền cố định khi khách mua đủ các sản phẩm trong combo (ví dụ xe kèm phụ kiện).
          </DialogDescription>
        </DialogHeader>

        <form noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-col">
          <div className="min-h-0 space-y-5 overflow-y-auto px-5 py-4">
            <fieldset disabled={saving} className="grid gap-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
                <StoreField label="Tên combo" htmlFor="combo-name" required error={errors.name} errorId="combo-error-name">
                  <input
                    id="combo-name"
                    name="name"
                    required
                    maxLength={120}
                    value={draft.name}
                    aria-invalid={!!errors.name}
                    aria-describedby={errors.name ? "combo-error-name" : undefined}
                    placeholder="VD: Combo xe + mũ Trail"
                    onChange={(event) => {
                      setDraft((previous) => ({ ...previous, name: event.target.value }));
                      setErrors((previous) => ({ ...previous, name: undefined }));
                    }}
                    className={storeInputClasses}
                  />
                </StoreField>

                <StoreField
                  label="Số tiền giảm (₫)"
                  htmlFor="combo-discount_amount"
                  required
                  error={errors.discount_amount}
                  errorId="combo-error-discount_amount"
                  hint={amount !== null ? formatVnd(amount) : "Số nguyên VND"}
                >
                  <input
                    id="combo-discount_amount"
                    name="discount_amount"
                    required
                    inputMode="numeric"
                    value={draft.discount_amount}
                    aria-invalid={!!errors.discount_amount}
                    aria-describedby={errors.discount_amount ? "combo-error-discount_amount" : undefined}
                    onChange={(event) => {
                      setDraft((previous) => ({ ...previous, discount_amount: event.target.value }));
                      setErrors((previous) => ({ ...previous, discount_amount: undefined }));
                    }}
                    className={`${storeInputClasses} tabular-nums`}
                  />
                </StoreField>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <StoreField label="Thời gian bắt đầu" htmlFor="combo-starts_at" required error={errors.starts_at} errorId="combo-error-starts_at">
                  <input
                    id="combo-starts_at"
                    name="starts_at"
                    required
                    type="datetime-local"
                    value={draft.starts_at}
                    aria-invalid={!!errors.starts_at}
                    aria-describedby={errors.starts_at ? "combo-error-starts_at" : undefined}
                    onChange={(event) => {
                      setDraft((previous) => ({ ...previous, starts_at: event.target.value }));
                      setErrors((previous) => ({ ...previous, starts_at: undefined, ends_at: undefined }));
                    }}
                    className={`${storeInputClasses} tabular-nums`}
                  />
                </StoreField>
                <StoreField label="Thời gian kết thúc" htmlFor="combo-ends_at" required error={errors.ends_at} errorId="combo-error-ends_at">
                  <input
                    id="combo-ends_at"
                    name="ends_at"
                    required
                    type="datetime-local"
                    value={draft.ends_at}
                    aria-invalid={!!errors.ends_at}
                    aria-describedby={errors.ends_at ? "combo-error-ends_at" : undefined}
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
                  onChange={(event) => setDraft((previous) => ({ ...previous, is_active: event.target.checked }))}
                  className="size-4 accent-brand-600"
                />
                Kích hoạt combo theo khung thời gian đã chọn
              </label>

              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-body-sm font-medium text-fg-muted">
                    Sản phẩm trong combo <span className="text-danger-600">*</span>
                  </span>
                  <span className="text-caption tabular-nums text-fg-muted">
                    Đã chọn {draft.product_ids.length} sản phẩm (tối thiểu {MIN_COMBO_PRODUCTS})
                  </span>
                </div>
                <div className="overflow-hidden rounded-md border border-border">
                  <div className="relative border-b border-border bg-bg-subtle p-2">
                    <Search aria-hidden className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-fg-muted" />
                    <input
                      type="search"
                      aria-label="Lọc sản phẩm trong combo"
                      placeholder="Lọc theo tên sản phẩm hoặc danh mục…"
                      value={productQuery}
                      onChange={(event) => setProductQuery(event.target.value)}
                      className="h-9 w-full rounded-sm border border-border bg-bg pl-8 pr-3 text-body-sm text-fg placeholder:text-fg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                    />
                  </div>
                  <div className="max-h-48 divide-y divide-border overflow-y-auto bg-bg">
                    {filteredProducts.length === 0 ? (
                      <p className="px-3 py-4 text-center text-body-sm text-fg-muted">Không có sản phẩm phù hợp.</p>
                    ) : (
                      filteredProducts.map((product) => {
                        const checked = draft.product_ids.includes(product.id);
                        return (
                          <label key={product.id} className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 py-2 text-body-sm hover:bg-bg-subtle">
                            <span className="flex min-w-0 items-center gap-2.5">
                              <input
                                type="checkbox"
                                name="product_ids"
                                checked={checked}
                                onChange={() => toggleProduct(product.id)}
                                className="size-4 shrink-0 accent-brand-600"
                              />
                              <span className="min-w-0">
                                <span className="block truncate font-medium text-fg">{product.name}</span>
                                <span className="block text-caption text-fg-muted">{product.category.name}</span>
                              </span>
                            </span>
                            <span className="shrink-0 text-caption font-medium tabular-nums text-fg-muted">
                              {product.min_price_minor !== null ? formatVnd(product.min_price_minor) : "Chưa có giá"}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
                {errors.product_ids && (
                  <p role="alert" className="mt-1 text-caption text-danger-600">{errors.product_ids}</p>
                )}
              </div>

              {selectedProducts.length > 0 && (
                <div className="rounded-md border border-border bg-bg-subtle p-4">
                  <h3 className="text-body-sm font-semibold text-fg">Xem trước combo</h3>
                  {priced && amount !== null ? (
                    <div className="mt-3 flex flex-wrap items-baseline gap-3">
                      <span className="text-price font-semibold tabular-nums text-accent-600">
                        {formatVnd(Math.max(0, originalTotal - amount))}
                      </span>
                      <span className="text-body-sm tabular-nums text-fg-muted line-through">{formatVnd(originalTotal)}</span>
                      <span className="text-caption tabular-nums text-fg-muted">(Giảm {formatVnd(Math.min(amount, originalTotal))})</span>
                    </div>
                  ) : (
                    <p className="mt-2 text-caption text-fg-muted">Nhập số tiền giảm hợp lệ và chọn sản phẩm có giá để xem trước.</p>
                  )}
                  <p className="mt-2 text-caption text-fg-muted">
                    Giá ước tính phía trình duyệt; số tiền cuối cùng do máy chủ tính khi khách có đủ sản phẩm trong giỏ.
                  </p>
                </div>
              )}
            </fieldset>

            {message && (
              <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-body-sm text-danger-600">{message}</p>
            )}
          </div>

          <div className="flex shrink-0 justify-end gap-2 border-t border-border bg-bg-subtle px-5 py-3">
            <StoreButton type="button" variant="secondary" disabled={saving} onClick={onClose}>Hủy</StoreButton>
            <StoreButton type="submit" loading={saving}>{isEditing ? "Lưu thay đổi" : "Tạo combo"}</StoreButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
