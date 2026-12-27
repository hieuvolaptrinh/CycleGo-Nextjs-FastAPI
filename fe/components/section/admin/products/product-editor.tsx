"use client";

import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes, type ChangeEvent } from "react";
import Image from "next/image";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import { StoreField, storeInputClasses } from "@/components/storefront/form-field";
import { StoreButton } from "@/components/storefront/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { adminApi, ApiRequestError } from "@/lib/api";
import { listAdminCategories } from "@/lib/api/admin-categories";
import { slugifyCategoryName } from "@/lib/admin-category";
import {
  formatImageUrlList,
  MAX_PRODUCT_IMAGES,
  parseImageUrlList,
  productDraft,
  productFieldErrors,
  productPayload,
  validateImageFile,
  validateProduct,
  type ProductDraft,
  type ProductErrors,
} from "@/lib/admin-product";
import type { AdminOption, AdminProduct } from "@/lib/types";

const sectionStyle = "grid gap-3 sm:grid-cols-2";
type Key = keyof ProductDraft;

type UploadedImageResponse = {
  url: string;
  content_type: string;
  size_bytes: number;
  filename: string | null;
};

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
  const [customSlug, setCustomSlug] = useState(!!product);
  const [errors, setErrors] = useState<ProductErrors>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [options, setOptions] = useState<{ categories: AdminOption[]; brands: AdminOption[] } | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const imageList = parseImageUrlList(draft.image_urls);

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

  async function handleFilesSelected(event: ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!selectedFiles.length || uploadingImages) return;

    const remaining = MAX_PRODUCT_IMAGES - imageList.length;
    if (remaining <= 0) {
      setErrors(previous => ({
        ...previous,
        image_urls: `Mỗi sản phẩm tối đa ${MAX_PRODUCT_IMAGES} ảnh.`,
      }));
      return;
    }

    const filesToUpload = selectedFiles.slice(0, remaining);
    for (const file of filesToUpload) {
      const validationMessage = validateImageFile(file);
      if (validationMessage) {
        setErrors(previous => ({ ...previous, image_urls: validationMessage }));
        return;
      }
    }

    setErrors(previous => ({ ...previous, image_urls: undefined }));
    setUploadingImages(true);
    const uploadedUrls: string[] = [];
    try {
      for (const file of filesToUpload) {
        const formData = new FormData();
        formData.append("file", file);
        const uploaded = await adminApi.post<UploadedImageResponse>("uploads/images", formData);
        uploadedUrls.push(uploaded.url);
      }
      setDraft(previous => ({
        ...previous,
        image_urls: formatImageUrlList([...parseImageUrlList(previous.image_urls), ...uploadedUrls]),
      }));
      if (selectedFiles.length > remaining) {
        setErrors(previous => ({
          ...previous,
          image_urls: `Đã tải ${remaining} ảnh đầu tiên (tối đa ${MAX_PRODUCT_IMAGES} ảnh mỗi sản phẩm).`,
        }));
      }
    } catch (cause) {
      if (uploadedUrls.length > 0) {
        setDraft(previous => ({
          ...previous,
          image_urls: formatImageUrlList([...parseImageUrlList(previous.image_urls), ...uploadedUrls]),
        }));
      }
      setErrors(previous => ({
        ...previous,
        image_urls: cause instanceof Error ? cause.message : "Tải ảnh lên thất bại.",
      }));
    } finally {
      setUploadingImages(false);
    }
  }

  function removeImageAt(index: number) {
    const next = imageList.filter((_, i) => i !== index);
    change("image_urls", formatImageUrlList(next));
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
    if (saving || uploadingImages || !options) return;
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
    if (product && !Object.keys(payload).length) return onClose();
    setSaving(true);
    try {
      const saved = product ? await adminApi.patch<AdminProduct>("products/" + product.id, payload)
        : await adminApi.post<AdminProduct>("products", payload);
      onSaved(saved);
    } catch (cause) {
      setSaving(false);
      setMessage(cause instanceof Error ? cause.message : "Không lưu được sản phẩm.");
      if (cause instanceof ApiRequestError) showErrors(productFieldErrors(cause.errors ?? []));
    }
  }

  const busy = saving || uploadingImages;

  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <DialogContent showCloseButton={!busy} style={{ width: "min(40rem, calc(100vw - 2rem))" }} className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden bg-bg p-0 text-fg sm:max-w-none">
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
            <StoreField
              {...fieldProps("image_urls", "Ảnh sản phẩm")}
              hint={`Hỗ trợ JPG, PNG, WebP · Tối đa 5 MB/ảnh (${imageList.length}/${MAX_PRODUCT_IMAGES} ảnh).`}
              hintId="product-image-urls-hint"
            >
              <div className="space-y-3">
                <input
                  ref={fileInputRef}
                  id="product-image_urls"
                  name="image_urls"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={busy || imageList.length >= MAX_PRODUCT_IMAGES}
                  aria-describedby={errors.image_urls ? "error-image_urls" : "product-image-urls-hint"}
                  className="sr-only"
                  onChange={event => void handleFilesSelected(event)}
                />
                <div className="flex flex-wrap items-center gap-3">
                  <StoreButton
                    type="button"
                    variant="secondary"
                    size="md"
                    loading={uploadingImages}
                    disabled={saving || imageList.length >= MAX_PRODUCT_IMAGES}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload aria-hidden className="size-4" />
                    {uploadingImages ? "Đang tải ảnh lên…" : "Chọn ảnh từ máy"}
                  </StoreButton>
                  {imageList.length === 0 && (
                    <span className="inline-flex items-center gap-1.5 text-caption text-fg-muted">
                      <ImagePlus aria-hidden className="size-4" />
                      Chưa có ảnh nào được chọn
                    </span>
                  )}
                </div>
                {imageList.length > 0 && (
                  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {imageList.map((url, index) => (
                      <li
                        key={`${url}-${index}`}
                        className="group relative overflow-hidden rounded-md border border-border bg-bg-subtle"
                      >
                        <div className="relative aspect-4/3 w-full">
                          <Image
                            src={url}
                            alt={`Ảnh sản phẩm ${index + 1}`}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        </div>
                        {index === 0 && (
                          <span className="absolute top-1.5 left-1.5 rounded-sm bg-navy-900/85 px-1.5 py-0.5 text-caption font-medium text-white">
                            Ảnh chính
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`Xóa ảnh ${index + 1}`}
                          onClick={() => removeImageAt(index)}
                          className="absolute top-1.5 right-1.5 inline-flex size-8 items-center justify-center rounded-md bg-bg/90 text-danger-600 shadow-xs transition-colors hover:bg-danger-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-50"
                        >
                          <Trash2 aria-hidden className="size-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </StoreField>
          </fieldset>
        </div>
        {message && <p role="alert" className="shrink-0 bg-danger-50 px-5 py-2 text-danger-600">{message}</p>}
        <div className="flex shrink-0 justify-end gap-2 border-t border-border bg-bg-subtle px-5 py-3">
          <StoreButton variant="secondary" onClick={onClose} disabled={busy}>Hủy</StoreButton>
          <StoreButton type="submit" loading={saving} disabled={!options || uploadingImages}>{product ? "Lưu thay đổi" : "Tạo sản phẩm"}</StoreButton>
        </div>
      </form>
    </DialogContent>
  </Dialog>;
}
