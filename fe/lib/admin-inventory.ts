import type { AdminProduct, AdminVariant } from "./types";

const MAX_INT32 = 2_147_483_647;
const MAX_PRICE_MINOR = 9_007_199_254_740_991;

export type VariantDraft = {
  sku: string;
  size: string;
  color: string;
  unit_price_minor: string;
  on_hand: string;
  is_active: boolean;
};

export type VariantErrors = Partial<Record<keyof VariantDraft, string>>;

export function variantDraft(variant: AdminVariant | null): VariantDraft {
  return {
    sku: variant?.sku ?? "",
    size: variant?.size ?? "",
    color: variant?.color ?? "",
    unit_price_minor: variant ? String(variant.unit_price_minor) : "",
    on_hand: variant ? String(variant.on_hand) : "0",
    is_active: variant?.is_active ?? true,
  };
}

export function variantAction(variant: Pick<AdminVariant, "has_orders" | "is_active">) {
  if (!variant.has_orders) return "delete" as const;
  return variant.is_active ? ("hide" as const) : null;
}

export function validateStockInput(raw: string): { value: number | null; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: null, error: "Nhập số lượng tồn kho." };
  }
  if (!/^-?\d+$/.test(trimmed)) {
    return { value: null, error: "Tồn kho phải là số nguyên." };
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    return { value: null, error: "Tồn kho không được âm." };
  }
  if (parsed > MAX_INT32) {
    return { value: null, error: "Tồn kho vượt quá giới hạn cho phép." };
  }
  return { value: parsed, error: null };
}

export function validateVariantDraft(
  draft: VariantDraft,
  productType: AdminProduct["product_type"],
  editing: AdminVariant | null = null,
): VariantErrors {
  const errors: VariantErrors = {};
  const sku = draft.sku.trim();
  const size = draft.size.trim();
  const color = draft.color.trim();

  if (editing && !sku) {
    errors.sku = "Nhập mã SKU.";
  } else if (sku.length > 64) {
    errors.sku = "Mã SKU tối đa 64 ký tự.";
  }

  if (productType === "bicycle" && !size) {
    errors.size = "Nhập kích thước (size) cho mẫu xe.";
  } else if (size.length > 64) {
    errors.size = "Kích thước tối đa 64 ký tự.";
  }

  if (color.length > 64) {
    errors.color = "Màu sắc tối đa 64 ký tự.";
  }

  const priceRaw = draft.unit_price_minor.trim();
  if (!priceRaw) {
    errors.unit_price_minor = "Nhập giá bán (VND).";
  } else if (!/^\d+$/.test(priceRaw)) {
    errors.unit_price_minor = "Nhập giá VND nguyên, từ 0 trở lên.";
  } else {
    const price = Number(priceRaw);
    if (!Number.isSafeInteger(price) || price < 0 || price > MAX_PRICE_MINOR) {
      errors.unit_price_minor = "Giá bán không hợp lệ.";
    }
  }

  if (!editing) {
    const stock = validateStockInput(draft.on_hand);
    if (stock.error) {
      errors.on_hand = stock.error;
    }
  }

  return errors;
}

export function variantCreatePayload(draft: VariantDraft): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    unit_price_minor: Number(draft.unit_price_minor.trim()),
    on_hand: Number(draft.on_hand.trim()),
    is_active: draft.is_active,
  };
  if (draft.sku.trim()) payload.sku = draft.sku.trim();
  if (draft.size.trim()) payload.size = draft.size.trim();
  if (draft.color.trim()) payload.color = draft.color.trim();
  return payload;
}

export function variantUpdatePayload(
  draft: VariantDraft,
  original: AdminVariant,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  const sku = draft.sku.trim();
  const size = draft.size.trim() || null;
  const color = draft.color.trim() || null;
  const price = Number(draft.unit_price_minor.trim());

  if (sku !== original.sku) payload.sku = sku;
  if (size !== (original.size ?? null)) payload.size = size;
  if (color !== (original.color ?? null)) payload.color = color;
  if (price !== original.unit_price_minor) payload.unit_price_minor = price;
  if (draft.is_active !== original.is_active) payload.is_active = draft.is_active;

  return payload;
}

export function variantFieldErrors(
  items: Array<{ field: string | null; message: string }>,
): VariantErrors {
  const mapped: VariantErrors = {};
  const known = new Set<keyof VariantDraft>([
    "sku",
    "size",
    "color",
    "unit_price_minor",
    "on_hand",
    "is_active",
  ]);
  for (const item of items) {
    const key = item.field?.split(".")[0] as keyof VariantDraft | undefined;
    if (key && known.has(key) && !mapped[key]) {
      mapped[key] = item.message;
    }
  }
  return mapped;
}

export function variantOptionLabel(variant: Pick<AdminVariant, "size" | "color">): string {
  const parts = [variant.size, variant.color].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Mặc định";
}
