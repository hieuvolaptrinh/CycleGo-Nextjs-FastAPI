import type { AdminProduct } from "./types";

export function productListPath(query: string, page: number, pageSize = 12) {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  if (query.trim()) params.set("q", query.trim());
  return "products?" + params;
}

export function productAction(product: Pick<AdminProduct, "has_orders" | "is_active">) {
  if (!product.has_orders) return "delete";
  return product.is_active ? "hide" : null;
}

export function canRestoreProduct(product: Pick<AdminProduct, "is_active">) {
  return !product.is_active;
}

export function productStockMetrics(
  product: Pick<AdminProduct, "variant_count" | "total_on_hand" | "total_available">,
) {
  return {
    variants: Math.max(0, product.variant_count ?? 0),
    onHand: Math.max(0, product.total_on_hand ?? 0),
    available: Math.max(0, product.total_available ?? 0),
  };
}

export function productDraft(p: AdminProduct | null) {
  return {
    name: p?.name ?? "", slug: p?.slug ?? "", product_type: p?.product_type ?? "bicycle",
    category_id: String(p?.category.id ?? ""), brand_id: String(p?.brand?.id ?? ""),
    unit_price_minor: String(p?.min_price_minor ?? ""), image_urls: p?.image_urls.join("\n") ?? "",
    gear_count: String(p?.bicycle_specs?.gear_count ?? ""),
    wheel_size_inches: String(p?.bicycle_specs?.wheel_size_inches ?? ""),
    brake_type: p?.bicycle_specs?.brake_type ?? "", frame_material: p?.bicycle_specs?.frame_material ?? "",
  };
}
export type ProductDraft = ReturnType<typeof productDraft>;
export type ProductErrors = Partial<Record<keyof ProductDraft, string>>;

export function validateProduct(d: ProductDraft, original: AdminProduct | null = null): ProductErrors {
  const errors: ProductErrors = {};
  if (!d.name.trim() || Array.from(d.name.trim()).length > 255) errors.name = "Nhập tên từ 1 đến 255 ký tự.";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(d.slug) || d.slug.length > 255) errors.slug = "Dùng chữ thường, số và dấu gạch ngang.";
  if (!Number.isSafeInteger(Number(d.category_id)) || Number(d.category_id) <= 0) errors.category_id = "Chọn danh mục.";
  const priceChanged = !original || d.unit_price_minor !== String(original.min_price_minor ?? "");
  if (priceChanged && (!/^\d+$/.test(d.unit_price_minor) || !Number.isSafeInteger(Number(d.unit_price_minor)))) {
    errors.unit_price_minor = "Nhập giá VND nguyên, từ 0 trở lên.";
  }
  const urls = imageUrls(d.image_urls);
  if (urls.length > 20 || urls.some(u => u.length > 2048 || !isImageUrl(u))) {
    errors.image_urls = "Nhập tối đa 20 URL ảnh hợp lệ, mỗi dòng một URL.";
  }
  if (d.product_type === "bicycle") {
    if (d.gear_count && (!/^\d+$/.test(d.gear_count) || Number(d.gear_count) < 1 || Number(d.gear_count) > 2147483647)) errors.gear_count = "Nhập số tốc độ nguyên dương.";
    if (d.wheel_size_inches && (!/^\d{1,3}(\.\d{1,2})?$/.test(d.wheel_size_inches) || Number(d.wheel_size_inches) <= 0)) errors.wheel_size_inches = "Nhập cỡ bánh từ 0,01 đến 999,99 inch.";
  }
  return errors;
}

function isImageUrl(value: string) {
  if (/\s|\\/.test(value)) return false;
  if (value.startsWith("/")) return value.length > 1 && !value.startsWith("//");
  return /^https?:\/\//.test(value) && URL.canParse(value);
}

export const MAX_PRODUCT_IMAGES = 20;
export const MAX_IMAGE_FILE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function parseImageUrlList(value: string): string[] {
  return value.split("\n").map(s => s.trim()).filter(Boolean);
}

export function formatImageUrlList(urls: string[]): string {
  return urls.map(s => s.trim()).filter(Boolean).join("\n");
}

export function validateImageFile(file: { type: string; size: number }): string | null {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type.toLowerCase())) {
    return "Chỉ hỗ trợ tệp ảnh định dạng JPG, PNG hoặc WebP.";
  }
  if (file.size <= 0) {
    return "Tệp ảnh không được để trống.";
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    return "Dung lượng ảnh vượt quá giới hạn 5 MB.";
  }
  return null;
}

function imageUrls(value: string) {
  return parseImageUrlList(value);
}

export function productPayload(d: ProductDraft, original: AdminProduct | null): Record<string, unknown> {
  const previous = productDraft(original);
  const payload: Record<string, unknown> = {};
  if (!original) payload.product_type = d.product_type;
  for (const field of ["name", "slug"] as const) {
    if (!original || d[field].trim() !== previous[field]) payload[field] = d[field].trim();
  }
  for (const field of ["category_id", "brand_id", "unit_price_minor"] as const) {
    const value = d[field] === "" ? null : Number(d[field]);
    const oldValue = previous[field] === "" ? null : Number(previous[field]);
    if (!original || value !== oldValue) payload[field] = value;
  }
  if (!original || d.image_urls !== previous.image_urls) payload.image_urls = imageUrls(d.image_urls);
  const specKeys = ["wheel_size_inches", "gear_count", "brake_type", "frame_material"] as const;
  if (d.product_type === "bicycle" && (!original || specKeys.some(k => d[k] !== previous[k]))) {
    // The product endpoint replaces the complete specs object on PATCH.
    payload.bicycle_specs = specKeys.some(k => d[k].trim()) ? {
      wheel_size_inches: d.wheel_size_inches || null, gear_count: Number(d.gear_count) || null,
      brake_type: d.brake_type.trim() || null, frame_material: d.frame_material.trim() || null,
    } : null;
  }
  return payload;
}

export function productFieldErrors(details: {field?: string | null; message: string}[]): ProductErrors {
  const errors: ProductErrors = {};
  const fields = productDraft(null);
  for (const detail of details) {
    const key = detail.field?.replace(/^bicycle_specs\./, "").split(".")[0];
    if (key && Object.hasOwn(fields, key)) errors[key as keyof ProductDraft] = detail.message;
  }
  return errors;
}
