"use client";

import { useEffect, useState, type FormEvent, type InputHTMLAttributes, type ChangeEvent } from "react";
import { StoreField, storeInputClasses } from "@/components/storefront/form-field";
import { StoreButton } from "@/components/storefront/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { adminApi, ApiRequestError } from "@/lib/api";
import { listAdminCategories } from "@/lib/api/admin-categories";
import { slugifyCategoryName } from "@/lib/admin-category";
import { productDraft, productFieldErrors, productPayload, validateProduct, type ProductDraft, type ProductErrors } from "@/lib/admin-product";
import type { AdminOption, AdminProduct } from "@/lib/types";
import { ProductPhotos, type Photo } from "./product-photos";

const sectionStyle = "grid gap-3 sm:grid-cols-2";
type Key = keyof ProductDraft;

async function allCategories() {
  const first = await listAdminCategories(1, 100);
  const items = [...first.items];
  for (let page = 2; page <= Math.ceil(first.total / first.page_size); page++) {
    items.push(...(await listAdminCategories(page, first.page_size)).items);
  }
  return items;
}

export function ProductEditor({ product, onClose, onSaved }: {
  product: AdminProduct | null;
  onClose: () => void;
  onSaved: (product: AdminProduct) => void;
}) {
  const [draft, setDraft] = useState(() => productDraft(product));
  const [photos, setPhotos] = useState<Photo[]>(() => product?.image_urls.map((src, index) => ({ src, index })) ?? []);
  const [active, setActive] = useState(product?.is_active ?? true);
  const [customSlug, setCustomSlug] = useState(!!product);
  const [errors, setErrors] = useState<ProductErrors>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [options, setOptions] = useState<{ categories: AdminOption[]; brands: AdminOption[] } | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    Promise.all([allCategories(), adminApi.get<AdminOption[]>("brands")])
      .then(([categories, brands]) => { if (current) setOptions({ categories, brands }); })
      .catch(cause => { if (current) setLoadError(cause instanceof Error ? cause.message : "Không tải được danh mục và thương hiệu."); });
    return () => { current = false; };
  }, [attempt]);

  function change(key: Key, value: string) {
    if (key === "slug") setCustomSlug(true);
    setDraft(previous => ({
      ...previous, [key]: value,
      ...(key === "name" && !customSlug ? { slug: slugifyCategoryName(value) } : {}),
    }));
    setErrors(previous => ({ ...previous, [key]: undefined }));
  }

  function props(key: Key) {
    return {
      id: "product-" + key, name: key, value: draft[key], className: storeInputClasses,
      "aria-invalid": !!errors[key], "aria-describedby": errors[key] ? "error-" + key : undefined,
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => change(key, event.target.value),
    };
  }
  function fieldProps(key: Key, label: string) {
    return { label, htmlFor: "product-" + key, error: errors[key], errorId: "error-" + key };
  }

  function input(key: Key, label: string, attrs: InputHTMLAttributes<HTMLInputElement> = {}) {
    return <StoreField {...fieldProps(key, label)} required={attrs.required}><input {...props(key)} {...attrs} /></StoreField>;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !options) return;
    const form = event.currentTarget;
    function showErrors(next: ProductErrors) {
      setErrors(next);
      const first = form.elements.namedItem(Object.keys(next)[0]);
      if (first instanceof HTMLElement) requestAnimationFrame(() => first.focus());
    }
    const next = validateProduct(draft, product);
    setMessage("");
    if (Object.keys(next).length) {
      showErrors(next);
      return;
    }
    const payload = productPayload(draft, product);
    if (active !== (product?.is_active ?? true)) payload.is_active = active;
    const changed = photos.length !== (product?.image_urls.length ?? 0) || photos.some((p, i) => p.index !== i);
    let body: FormData | typeof payload = payload;
    if (changed) {
      delete payload.image_urls;
      body = new FormData();
      body.set("payload", JSON.stringify({ ...payload, image_order: photos.map(p => p.index ?? null) }));
      for (const photo of photos) if (photo.file) body.append("files", photo.file);
    }
    if (product && !changed && !Object.keys(payload).length) return onClose();
    setSaving(true);
    try {
      const suffix = changed ? "/with-images" : "";
      const saved = product ? await adminApi.patch<AdminProduct>("products/" + product.id + suffix, body)
        : await adminApi.post<AdminProduct>("products" + suffix, body);
      onSaved(saved);
    } catch (cause) {
      setSaving(false);
      setMessage(cause instanceof ApiRequestError && cause.status === 413
        ? "Tệp tải lên quá lớn. Hãy giảm dung lượng hoặc chọn ít ảnh hơn."
        : cause instanceof Error ? cause.message : "Không lưu được sản phẩm.");
      if (cause instanceof ApiRequestError) showErrors(productFieldErrors(cause.errors ?? []));
    }
  }

  return <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }}>
    <DialogContent showCloseButton={!saving} style={{ width: "min(40rem, calc(100vw - 2rem))" }} className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden bg-bg p-0 text-fg sm:max-w-none">
      <DialogHeader className="shrink-0 border-b border-border px-5 py-4">
        <DialogTitle className="pr-6 text-h3">{product ? "Sửa sản phẩm" : "Thêm sản phẩm"}</DialogTitle>
        <DialogDescription>{product ? product.name : "Nhập thông tin để đăng sản phẩm lên cửa hàng."}</DialogDescription>
      </DialogHeader>
      <form noValidate onSubmit={submit} className="flex min-h-0 flex-col">
        <div className="min-h-0 space-y-5 overflow-y-auto px-5 py-4">
          {loadError && <div role="alert" className="rounded-md bg-danger-50 p-3 text-danger-600">{loadError} <StoreButton variant="ghost" onClick={() => { setLoadError(""); setAttempt(n => n + 1); }}>Thử lại</StoreButton></div>}
          {!options && !loadError && <p role="status" className="text-fg-muted">Đang tải danh mục và thương hiệu…</p>}
          <fieldset disabled={saving} className="grid min-w-0 gap-4">
            <div className={sectionStyle}>
              <StoreField {...fieldProps("product_type", "Loại sản phẩm")}>
                <select {...props("product_type")} disabled={!!product}><option value="bicycle">Xe đạp</option><option value="accessory">Phụ kiện</option></select>
              </StoreField>
              {input("name", "Tên sản phẩm", { required: true, maxLength: 255 })}
            </div>
            {input("slug", "Đường dẫn (slug)", { required: true, maxLength: 255, spellCheck: false })}
            <div className={sectionStyle}>
              <StoreField {...fieldProps("category_id", "Danh mục")} required>
                <select {...props("category_id")} required disabled={!options}><option value="">Chọn danh mục</option>{(options?.categories ?? (product ? [product.category] : [])).map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select>
              </StoreField>
              <StoreField {...fieldProps("brand_id", "Thương hiệu")}>
                <select {...props("brand_id")} disabled={!options}><option value="">Chưa chọn</option>{(options?.brands ?? (product?.brand ? [product.brand] : [])).map(b => <option value={b.id} key={b.id}>{b.name}</option>)}</select>
              </StoreField>
            </div>
            {input("unit_price_minor", "Giá bán (VND)", { inputMode: "numeric", required: !product || product.min_price_minor !== null })}
            {product && product.variant_count > 1 && <p className="text-caption text-fg-muted">Đổi giá tại đây sẽ áp dụng cùng một mức giá cho các biến thể đang bán, hoặc toàn bộ biến thể nếu tất cả đã ẩn.</p>}
            {draft.product_type === "bicycle" && <fieldset className="min-w-0 border-t border-border pt-3">
              <legend className="pr-2 font-semibold text-navy-700">Thông số xe</legend>
              <div className={sectionStyle}>
                {input("frame_material", "Chất liệu khung", { maxLength: 120 })}
                {input("brake_type", "Loại phanh", { maxLength: 120 })}
                {input("wheel_size_inches", "Cỡ bánh (inch)", { inputMode: "decimal" })}
                {input("gear_count", "Số tốc độ", { inputMode: "numeric" })}
              </div>
            </fieldset>}
            <ProductPhotos photos={photos} onChange={setPhotos} error={errors.image_urls} />
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" className="size-4 accent-brand-700" checked={active} onChange={event => setActive(event.target.checked)} />
              Hiển thị sản phẩm trên cửa hàng
            </label>
          </fieldset>
        </div>
        {message && <p role="alert" className="shrink-0 bg-danger-50 px-5 py-2 text-danger-600">{message}</p>}
        <div className="flex shrink-0 justify-end gap-2 border-t border-border bg-bg-subtle px-5 py-3">
          <StoreButton variant="secondary" onClick={onClose} disabled={saving}>Hủy</StoreButton>
          <StoreButton type="submit" loading={saving} disabled={!options}>{product ? "Lưu thay đổi" : "Tạo sản phẩm"}</StoreButton>
        </div>
      </form>
    </DialogContent>
  </Dialog>;
}
