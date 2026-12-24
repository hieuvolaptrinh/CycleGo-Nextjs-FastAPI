"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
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
  validateVariantDraft,
  variantCreatePayload,
  variantDraft,
  variantFieldErrors,
  variantUpdatePayload,
  type VariantDraft,
  type VariantErrors,
} from "@/lib/admin-inventory";
import type { AdminProduct, AdminVariant } from "@/lib/types";

type VariantEditorProps = {
  product: AdminProduct;
  variant: AdminVariant | null;
  onClose: () => void;
  onSaved: (variant: AdminVariant, created: boolean) => void;
};

type TextKey = "sku" | "size" | "color" | "unit_price_minor" | "on_hand";

export function VariantEditor({ product, variant, onClose, onSaved }: VariantEditorProps) {
  const [draft, setDraft] = useState<VariantDraft>(() => variantDraft(variant));
  const [errors, setErrors] = useState<VariantErrors>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const isEditing = variant !== null;
  const requireSize = product.product_type === "bicycle";

  function handleChange(key: TextKey, value: string) {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
    setMessage("");
  }

  function inputProps(key: TextKey) {
    return {
      id: `variant-${key}`,
      name: key,
      value: draft[key],
      className: storeInputClasses,
      "aria-invalid": !!errors[key],
      "aria-describedby": errors[key] ? `variant-error-${key}` : undefined,
      onChange: (event: ChangeEvent<HTMLInputElement>) => handleChange(key, event.target.value),
    };
  }

  function focusFirstError(form: HTMLFormElement, nextErrors: VariantErrors) {
    const firstKey = Object.keys(nextErrors)[0];
    if (!firstKey) return;
    const target = form.elements.namedItem(firstKey);
    if (target instanceof HTMLElement) {
      requestAnimationFrame(() => target.focus());
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const form = event.currentTarget;
    const nextErrors = validateVariantDraft(draft, product.product_type, variant);
    setMessage("");
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      focusFirstError(form, nextErrors);
      return;
    }

    const payload = variant ? variantUpdatePayload(draft, variant) : variantCreatePayload(draft);
    if (variant && Object.keys(payload).length === 0) {
      onClose();
      return;
    }

    setSaving(true);
    try {
      const saved = variant
        ? await adminApi.patch<AdminVariant>(
            `products/${product.id}/variants/${variant.id}`,
            payload,
          )
        : await adminApi.post<AdminVariant>(`products/${product.id}/variants`, payload);
      onSaved(saved, !variant);
    } catch (cause) {
      setSaving(false);
      setMessage(cause instanceof Error ? cause.message : "Không thể lưu biến thể.");
      if (cause instanceof ApiRequestError && cause.errors?.length) {
        const mapped = variantFieldErrors(cause.errors);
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
        className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden bg-bg p-0 text-fg sm:max-w-lg"
      >
        <DialogHeader className="shrink-0 border-b border-border px-5 py-4">
          <DialogTitle className="pr-6 text-h3">
            {isEditing ? "Sửa biến thể" : "Thêm biến thể"}
          </DialogTitle>
          <DialogDescription>
            {product.name} · {product.product_type === "bicycle" ? "Xe đạp" : "Phụ kiện"}
          </DialogDescription>
        </DialogHeader>

        <form noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-col">
          <div className="min-h-0 space-y-4 overflow-y-auto px-5 py-4">
            <fieldset disabled={saving} className="grid gap-4">
              <StoreField
                label="Mã SKU"
                htmlFor="variant-sku"
                required={isEditing}
                error={errors.sku}
                errorId="variant-error-sku"
                hint={isEditing ? undefined : "Để trống để hệ thống tự sinh theo mẫu xe, size và màu."}
              >
                <input
                  {...inputProps("sku")}
                  maxLength={64}
                  spellCheck={false}
                  placeholder="VD: DEMO-X1-L-RED"
                />
              </StoreField>

              <div className="grid gap-3 sm:grid-cols-2">
                <StoreField
                  label="Kích thước (Size)"
                  htmlFor="variant-size"
                  required={requireSize}
                  error={errors.size}
                  errorId="variant-error-size"
                >
                  <input
                    {...inputProps("size")}
                    required={requireSize}
                    maxLength={64}
                    placeholder={requireSize ? "VD: S, M, L" : "Tùy chọn"}
                  />
                </StoreField>

                <StoreField
                  label="Màu sắc"
                  htmlFor="variant-color"
                  error={errors.color}
                  errorId="variant-error-color"
                >
                  <input
                    {...inputProps("color")}
                    maxLength={64}
                    placeholder="VD: Đen, Đỏ"
                  />
                </StoreField>
              </div>

              <div className={isEditing ? "grid gap-3" : "grid gap-3 sm:grid-cols-2"}>
                <StoreField
                  label="Giá bán (VND)"
                  htmlFor="variant-unit_price_minor"
                  required
                  error={errors.unit_price_minor}
                  errorId="variant-error-unit_price_minor"
                >
                  <input
                    {...inputProps("unit_price_minor")}
                    required
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    className={`${storeInputClasses} tabular-nums`}
                  />
                </StoreField>

                {!isEditing && (
                  <StoreField
                    label="Tồn kho ban đầu"
                    htmlFor="variant-on_hand"
                    required
                    error={errors.on_hand}
                    errorId="variant-error-on_hand"
                  >
                    <input
                      {...inputProps("on_hand")}
                      required
                      type="number"
                      min="0"
                      step="1"
                      inputMode="numeric"
                      className={`${storeInputClasses} tabular-nums`}
                    />
                  </StoreField>
                )}
              </div>

              {isEditing && (
                <label className="flex min-h-11 items-center gap-2.5 text-body-sm text-fg">
                  <input
                    type="checkbox"
                    checked={draft.is_active}
                    onChange={(event) =>
                      setDraft((previous) => ({ ...previous, is_active: event.target.checked }))
                    }
                    className="size-4 accent-brand-600"
                  />
                  Đang mở bán trên cửa hàng
                </label>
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
              {isEditing ? "Lưu thay đổi" : "Tạo biến thể"}
            </StoreButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
