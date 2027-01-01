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
  calculateComboPreview,
  comboCreatePayload,
  comboDraft,
  comboFieldErrors,
  comboProductIds,
  comboUpdatePayload,
  missingComboSkuProducts,
  parseFixedDiscountMinor,
  pruneVariantIdsForProducts,
  validateComboDraft,
  type ComboDraft,
  type ComboErrors,
} from "@/lib/admin-promotion";
import { formatVnd } from "@/lib/format";
import type { AdminProduct, AdminPromotion, AdminVariant } from "@/lib/types";
import { PromotionSkuSelector } from "./promotion-sku-selector";

type ComboPromotionEditorProps = {
  promotion: AdminPromotion | null;
  products: AdminProduct[];
  onClose: () => void;
  onSaved: (promotion: AdminPromotion, created: boolean) => void;
};

export function ComboPromotionEditor({
  promotion,
  products,
  onClose,
  onSaved,
}: ComboPromotionEditorProps) {
  const productById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );
  const [draft, setDraft] = useState<ComboDraft>(() => comboDraft(promotion, productById));
  const [bikeQuery, setBikeQuery] = useState("");
  const [accessoryQuery, setAccessoryQuery] = useState("");
  const [variantsByProduct, setVariantsByProduct] = useState<Record<number, AdminVariant[]>>({});
  const [errors, setErrors] = useState<ComboErrors>({});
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

  const selectedComboProductIds = useMemo(
    () => comboProductIds(draft),
    [draft],
  );

  const bicycles = useMemo(
    () => products.filter((product) => product.product_type === "bicycle"),
    [products],
  );
  const accessories = useMemo(
    () => products.filter((product) => product.product_type === "accessory"),
    [products],
  );

  const filteredBicycles = useMemo(() => {
    const keyword = bikeQuery.trim().toLowerCase();
    if (!keyword) return bicycles;
    return bicycles.filter(
      (product) =>
        product.name.toLowerCase().includes(keyword) ||
        product.slug.toLowerCase().includes(keyword) ||
        product.category.name.toLowerCase().includes(keyword),
    );
  }, [bicycles, bikeQuery]);

  const filteredAccessories = useMemo(() => {
    const keyword = accessoryQuery.trim().toLowerCase();
    if (!keyword) return accessories;
    return accessories.filter(
      (product) =>
        product.name.toLowerCase().includes(keyword) ||
        product.slug.toLowerCase().includes(keyword) ||
        product.category.name.toLowerCase().includes(keyword),
    );
  }, [accessories, accessoryQuery]);

  const selectedBicycle = useMemo(
    () => (draft.bicycle_id !== null ? productById.get(draft.bicycle_id) ?? null : null),
    [draft.bicycle_id, productById],
  );
  const selectedAccessories = useMemo(
    () =>
      draft.accessory_ids
        .map((id) => productById.get(id))
        .filter((item): item is AdminProduct => item !== undefined),
    [draft.accessory_ids, productById],
  );

  const discountMinor = parseFixedDiscountMinor(draft.discount_minor);
  const preview =
    selectedBicycle && selectedAccessories.length > 0 && discountMinor !== null
      ? calculateComboPreview(
          selectedBicycle.min_price_minor,
          selectedAccessories.map((item) => item.min_price_minor),
          discountMinor,
        )
      : null;

  function toggleAccessory(productId: number) {
    setDraft((previous) => {
      const exists = previous.accessory_ids.includes(productId);
      const nextAccessories = exists
        ? previous.accessory_ids.filter((id) => id !== productId)
        : [...previous.accessory_ids, productId];
      const nextProducts = comboProductIds({
        bicycle_id: previous.bicycle_id,
        accessory_ids: nextAccessories,
      });
      return {
        ...previous,
        accessory_ids: nextAccessories,
        variant_ids: pruneVariantIdsForProducts(
          previous.variant_ids,
          nextProducts,
          variantProductById,
        ),
      };
    });
    setErrors((previous) => ({ ...previous, accessory_ids: undefined, variant_ids: undefined }));
    setMessage("");
  }

  function focusFirstError(form: HTMLFormElement, nextErrors: ComboErrors) {
    const firstKey = Object.keys(nextErrors)[0];
    if (!firstKey) return;
    const element = form.elements.namedItem(firstKey);
    if (element instanceof HTMLElement) {
      requestAnimationFrame(() => element.focus());
    } else if (element instanceof RadioNodeList && element.length > 0) {
      const first = element.item(0);
      if (first instanceof HTMLElement) {
        requestAnimationFrame(() => first.focus());
      }
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const form = event.currentTarget;
    const nextErrors = validateComboDraft(draft);
    if (
      !nextErrors.variant_ids &&
      draft.variant_ids.length > 0 &&
      selectedComboProductIds.every((id) => id in variantsByProduct)
    ) {
      const missingProducts = missingComboSkuProducts(
        selectedComboProductIds,
        draft.variant_ids,
        variantProductById,
      );
      if (missingProducts.length > 0) {
        const names = missingProducts.map((id) => productById.get(id)?.name ?? `SP #${id}`);
        nextErrors.variant_ids = `Khi giới hạn theo SKU cho combo, mỗi sản phẩm cần chọn ít nhất 1 SKU (còn thiếu: ${names.join(", ")}), hoặc bấm “Áp dụng mọi SKU”.`;
      }
    }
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
      setMessage(cause instanceof Error ? cause.message : "Không thể lưu combo ưu đãi.");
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
        style={{
          width: "min(48rem, calc(100vw - 2rem))",
          maxHeight: "min(88dvh, 44rem)",
          display: "flex",
        }}
        className="flex flex-col gap-0 overflow-clip bg-bg p-0 text-fg sm:max-w-none"
      >
        <DialogHeader className="shrink-0 border-b border-border px-5 py-4">
          <DialogTitle className="pr-6 text-h3">
            {isEditing ? "Sửa combo ưu đãi" : "Tạo combo ưu đãi"}
          </DialogTitle>
          <DialogDescription>
            Cấu hình combo gồm 1 xe đạp chính kèm từ 1 phụ kiện trở lên với mức giảm cố định (VND).
          </DialogDescription>
        </DialogHeader>

        <form noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
            <fieldset disabled={saving} className="grid gap-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_210px]">
                <StoreField
                  label="Tên combo"
                  htmlFor="combo-name"
                  required
                  error={errors.name}
                  errorId="combo-error-name"
                >
                  <input
                    id="combo-name"
                    name="name"
                    required
                    maxLength={120}
                    value={draft.name}
                    aria-invalid={!!errors.name}
                    aria-describedby={errors.name ? "combo-error-name" : undefined}
                    placeholder="VD: Combo Trail X1 + Mũ bảo hiểm"
                    onChange={(event) => {
                      setDraft((previous) => ({ ...previous, name: event.target.value }));
                      setErrors((previous) => ({ ...previous, name: undefined }));
                    }}
                    className={storeInputClasses}
                  />
                </StoreField>

                <StoreField
                  label="Mức giảm cố định (VND)"
                  htmlFor="combo-discount_minor"
                  required
                  error={errors.discount_minor}
                  errorId="combo-error-discount_minor"
                  hint={discountMinor !== null ? `Giảm ${formatVnd(discountMinor)}` : "Số nguyên VND ≥ 1"}
                >
                  <input
                    id="combo-discount_minor"
                    name="discount_minor"
                    required
                    type="number"
                    min="1"
                    step="1000"
                    inputMode="numeric"
                    value={draft.discount_minor}
                    aria-invalid={!!errors.discount_minor}
                    aria-describedby={
                      errors.discount_minor ? "combo-error-discount_minor" : undefined
                    }
                    onChange={(event) => {
                      setDraft((previous) => ({
                        ...previous,
                        discount_minor: event.target.value,
                      }));
                      setErrors((previous) => ({ ...previous, discount_minor: undefined }));
                    }}
                    className={`${storeInputClasses} tabular-nums`}
                  />
                </StoreField>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <StoreField
                  label="Thời gian bắt đầu"
                  htmlFor="combo-starts_at"
                  required
                  error={errors.starts_at}
                  errorId="combo-error-starts_at"
                >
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
                  htmlFor="combo-ends_at"
                  required
                  error={errors.ends_at}
                  errorId="combo-error-ends_at"
                >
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
                  onChange={(event) =>
                    setDraft((previous) => ({ ...previous, is_active: event.target.checked }))
                  }
                  className="size-4 accent-brand-600"
                />
                Kích hoạt combo theo khung thời gian đã chọn
              </label>

              <div className="grid gap-4 lg:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-body-sm font-medium text-fg-muted">
                      Xe đạp chính (chọn 1) <span className="text-danger-600">*</span>
                    </span>
                    <span className="text-caption tabular-nums text-fg-muted">
                      {selectedBicycle ? "Đã chọn 1 xe" : "Chưa chọn"}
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
                        aria-label="Tìm xe đạp chính"
                        placeholder="Tìm theo tên xe hoặc danh mục…"
                        value={bikeQuery}
                        onChange={(event) => setBikeQuery(event.target.value)}
                        className="h-9 w-full rounded-sm border border-border bg-bg pl-8 pr-3 text-body-sm text-fg placeholder:text-fg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                      />
                    </div>
                    <div className="max-h-48 divide-y divide-border overflow-y-auto bg-bg">
                      {filteredBicycles.length === 0 ? (
                        <p className="px-3 py-4 text-center text-body-sm text-fg-muted">
                          {bicycles.length === 0
                            ? "Chưa có xe đạp nào trong danh mục sản phẩm."
                            : "Không tìm thấy xe đạp phù hợp."}
                        </p>
                      ) : (
                        filteredBicycles.map((bike) => {
                          const selected = draft.bicycle_id === bike.id;
                          return (
                            <label
                              key={bike.id}
                              className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 py-2 text-body-sm hover:bg-bg-subtle ${
                                selected ? "bg-brand-50/40" : ""
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2.5">
                                <input
                                  type="radio"
                                  name="bicycle_id"
                                  checked={selected}
                                  onChange={() => {
                                    setDraft((previous) => {
                                      const nextAccessories = previous.accessory_ids.filter(
                                        (id) => id !== bike.id,
                                      );
                                      const nextProducts = comboProductIds({
                                        bicycle_id: bike.id,
                                        accessory_ids: nextAccessories,
                                      });
                                      return {
                                        ...previous,
                                        bicycle_id: bike.id,
                                        accessory_ids: nextAccessories,
                                        variant_ids: pruneVariantIdsForProducts(
                                          previous.variant_ids,
                                          nextProducts,
                                          variantProductById,
                                        ),
                                      };
                                    });
                                    setErrors((previous) => ({
                                      ...previous,
                                      bicycle_id: undefined,
                                      variant_ids: undefined,
                                    }));
                                    setMessage("");
                                  }}
                                  className="size-4 shrink-0 accent-brand-600"
                                />
                                <span className="min-w-0">
                                  <span className="block truncate font-medium text-fg">
                                    {bike.name}
                                  </span>
                                  <span className="block text-caption text-fg-muted">
                                    {bike.category.name}
                                  </span>
                                </span>
                              </span>
                              <span className="shrink-0 text-caption font-medium tabular-nums text-fg-muted">
                                {bike.min_price_minor !== null
                                  ? formatVnd(bike.min_price_minor)
                                  : "Chưa có giá"}
                              </span>
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                  {errors.bicycle_id && (
                    <p role="alert" className="mt-1 text-caption text-danger-600">
                      {errors.bicycle_id}
                    </p>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-body-sm font-medium text-fg-muted">
                      Phụ kiện kèm theo (≥ 1) <span className="text-danger-600">*</span>
                    </span>
                    <span className="text-caption tabular-nums text-fg-muted">
                      Đã chọn {selectedAccessories.length} phụ kiện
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
                        aria-label="Tìm phụ kiện kèm theo"
                        placeholder="Tìm theo tên phụ kiện hoặc danh mục…"
                        value={accessoryQuery}
                        onChange={(event) => setAccessoryQuery(event.target.value)}
                        className="h-9 w-full rounded-sm border border-border bg-bg pl-8 pr-3 text-body-sm text-fg placeholder:text-fg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                      />
                    </div>
                    <div className="max-h-48 divide-y divide-border overflow-y-auto bg-bg">
                      {filteredAccessories.length === 0 ? (
                        <p className="px-3 py-4 text-center text-body-sm text-fg-muted">
                          {accessories.length === 0
                            ? "Chưa có phụ kiện nào trong danh mục sản phẩm."
                            : "Không tìm thấy phụ kiện phù hợp."}
                        </p>
                      ) : (
                        filteredAccessories.map((accessory) => {
                          const checked = draft.accessory_ids.includes(accessory.id);
                          return (
                            <label
                              key={accessory.id}
                              className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 py-2 text-body-sm hover:bg-bg-subtle ${
                                checked ? "bg-brand-50/40" : ""
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  name="accessory_ids"
                                  checked={checked}
                                  onChange={() => toggleAccessory(accessory.id)}
                                  className="size-4 shrink-0 accent-brand-600"
                                />
                                <span className="min-w-0">
                                  <span className="block truncate font-medium text-fg">
                                    {accessory.name}
                                  </span>
                                  <span className="block text-caption text-fg-muted">
                                    {accessory.category.name}
                                  </span>
                                </span>
                              </span>
                              <span className="shrink-0 text-caption font-medium tabular-nums text-fg-muted">
                                {accessory.min_price_minor !== null
                                  ? formatVnd(accessory.min_price_minor)
                                  : "Chưa có giá"}
                              </span>
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                  {errors.accessory_ids && (
                    <p role="alert" className="mt-1 text-caption text-danger-600">
                      {errors.accessory_ids}
                    </p>
                  )}
                </div>
              </div>

              <PromotionSkuSelector
                selectedProductIds={selectedComboProductIds}
                products={products}
                selectedVariantIds={draft.variant_ids}
                onChange={(nextVariantIds) => {
                  setDraft((previous) => ({ ...previous, variant_ids: nextVariantIds }));
                  setErrors((previous) => ({ ...previous, variant_ids: undefined }));
                }}
                onVariantsChange={setVariantsByProduct}
                disabled={saving}
                error={errors.variant_ids}
                hint="Để trống để áp dụng mọi phiên bản. Nếu giới hạn theo SKU, cần chọn ít nhất 1 SKU cho xe đạp chính và cho từng phụ kiện kèm theo để combo có thể kích hoạt khi thanh toán."
              />

              <div className="rounded-md border border-border bg-bg-subtle p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-body-sm font-semibold text-fg">Xem trước giỏ mẫu combo</h3>
                  {preview && (
                    <span className="inline-flex h-6 items-center rounded-sm bg-accent-600 px-2 text-caption tabular-nums text-neutral-0">
                      -{formatVnd(preview.discountMinor)}
                    </span>
                  )}
                </div>

                {preview && selectedBicycle ? (
                  <div className="mt-3 space-y-3">
                    <ul className="divide-y divide-border rounded-sm border border-border bg-bg text-body-sm">
                      <li className="flex items-center justify-between gap-3 px-3 py-2">
                        <span className="min-w-0 truncate">
                          <span className="mr-2 inline-flex rounded-sm bg-navy-50 px-1.5 py-0.5 text-caption font-medium text-navy-700">
                            Xe chính
                          </span>
                          <span className="font-medium text-fg">{selectedBicycle.name}</span>
                        </span>
                        <span className="shrink-0 tabular-nums text-fg-muted">
                          {selectedBicycle.min_price_minor !== null
                            ? formatVnd(selectedBicycle.min_price_minor)
                            : "Chưa có giá"}
                        </span>
                      </li>
                      {selectedAccessories.map((accessory) => (
                        <li
                          key={accessory.id}
                          className="flex items-center justify-between gap-3 px-3 py-2"
                        >
                          <span className="min-w-0 truncate">
                            <span className="mr-2 inline-flex rounded-sm bg-neutral-100 px-1.5 py-0.5 text-caption font-medium text-fg-muted">
                              Phụ kiện
                            </span>
                            <span className="text-fg">{accessory.name}</span>
                          </span>
                          <span className="shrink-0 tabular-nums text-fg-muted">
                            {accessory.min_price_minor !== null
                              ? formatVnd(accessory.min_price_minor)
                              : "Chưa có giá"}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <dl className="grid gap-2 text-body-sm sm:grid-cols-3">
                      <div className="rounded-sm border border-border bg-bg px-3 py-2">
                        <dt className="text-caption text-fg-muted">Tổng gốc giỏ mẫu</dt>
                        <dd className="mt-0.5 font-medium tabular-nums text-fg">
                          {formatVnd(preview.subtotalMinor)}
                        </dd>
                      </div>
                      <div className="rounded-sm border border-border bg-bg px-3 py-2">
                        <dt className="text-caption text-fg-muted">Giảm combo</dt>
                        <dd className="mt-0.5 font-semibold tabular-nums text-accent-600">
                          -{formatVnd(preview.discountMinor)}
                        </dd>
                      </div>
                      <div className="rounded-sm border border-border bg-bg px-3 py-2">
                        <dt className="text-caption text-fg-muted">Tạm tính sau giảm</dt>
                        <dd className="mt-0.5 font-semibold tabular-nums text-fg">
                          {formatVnd(preview.finalMinor)}
                        </dd>
                      </div>
                    </dl>

                    {preview.exceedsSubtotal && (
                      <p className="text-caption text-warning-600">
                        Mức giảm vượt quá tổng gốc giỏ mẫu nên số tiền giảm thực tế tối đa bằng{" "}
                        {formatVnd(preview.subtotalMinor)}.
                      </p>
                    )}
                    {preview.missingPrices > 0 && (
                      <p className="text-caption text-fg-muted">
                        Có {preview.missingPrices} sản phẩm chưa có biến thể/giá; tạm tính đang cộng
                        các sản phẩm đã có giá.
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mt-2 text-caption text-fg-muted">
                    Chọn 1 xe đạp chính, ít nhất 1 phụ kiện kèm theo và nhập mức giảm hợp lệ để xem
                    trước giỏ mẫu.
                  </p>
                )}

                <p className="mt-2 text-caption text-fg-muted">
                  Số tiền giảm cuối cùng trên đơn được hệ thống chốt tại bước thanh toán theo quy tắc tự động chọn
                  1 ưu đãi cao nhất giữa Sale, Combo và VIP.
                </p>
              </div>
            </fieldset>

            {message && (
              <p
                role="alert"
                className="rounded-md bg-danger-50 px-3 py-2 text-body-sm text-danger-600"
              >
                {message}
              </p>
            )}
          </div>

          <div className="flex shrink-0 justify-end gap-2 border-t border-border bg-bg-subtle px-5 py-3">
            <StoreButton type="button" variant="secondary" disabled={saving} onClick={onClose}>
              Hủy
            </StoreButton>
            <StoreButton type="submit" loading={saving}>
              {isEditing ? "Lưu thay đổi" : "Tạo combo"}
            </StoreButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
