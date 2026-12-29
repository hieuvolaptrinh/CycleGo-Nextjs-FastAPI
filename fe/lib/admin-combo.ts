import type { AdminPromotion } from "./types";

export const MIN_COMBO_PRODUCTS = 2;
export const MAX_COMBO_DISCOUNT_VND = 1_000_000_000;

export type ComboDraft = {
  name: string;
  discount_amount: string;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  product_ids: number[];
};

export type ComboErrors = Partial<
  Record<"name" | "discount_amount" | "starts_at" | "ends_at" | "product_ids", string>
>;

export function parseComboAmount(raw: string): number | null {
  const normalized = raw.trim().replace(/[.\s]/g, "");
  if (!/^\d+$/.test(normalized)) return null;
  const amount = Number(normalized);
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > MAX_COMBO_DISCOUNT_VND) return null;
  return amount;
}

export function comboDraft(promotion: AdminPromotion | null, now = new Date()): ComboDraft {
  if (promotion) {
    return {
      name: promotion.name,
      discount_amount: String(promotion.discount_value),
      starts_at: toLocalInput(promotion.starts_at),
      ends_at: toLocalInput(promotion.ends_at),
      is_active: promotion.is_active,
      product_ids: [...promotion.product_ids],
    };
  }
  const start = new Date(now.getTime());
  start.setSeconds(0, 0);
  const end = new Date(start.getTime() + 30 * 24 * 60 * 60 * 1000);
  return {
    name: "",
    discount_amount: "",
    starts_at: toLocalInput(start.toISOString()),
    ends_at: toLocalInput(end.toISOString()),
    is_active: true,
    product_ids: [],
  };
}

function toLocalInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function validateComboDraft(draft: ComboDraft): ComboErrors {
  const errors: ComboErrors = {};
  const name = draft.name.trim();
  if (!name || Array.from(name).length > 120) {
    errors.name = "Nhập tên combo từ 1 đến 120 ký tự.";
  }
  if (parseComboAmount(draft.discount_amount) === null) {
    errors.discount_amount = `Nhập số tiền giảm từ 1 đến ${MAX_COMBO_DISCOUNT_VND.toLocaleString("vi-VN")} ₫.`;
  }
  const startDate = draft.starts_at ? new Date(draft.starts_at) : null;
  const endDate = draft.ends_at ? new Date(draft.ends_at) : null;
  if (!startDate || Number.isNaN(startDate.getTime())) {
    errors.starts_at = "Chọn thời gian bắt đầu hợp lệ.";
  }
  if (!endDate || Number.isNaN(endDate.getTime())) {
    errors.ends_at = "Chọn thời gian kết thúc hợp lệ.";
  } else if (startDate && !Number.isNaN(startDate.getTime()) && endDate.getTime() <= startDate.getTime()) {
    errors.ends_at = "Thời gian kết thúc phải sau thời gian bắt đầu.";
  }
  if (new Set(draft.product_ids).size < MIN_COMBO_PRODUCTS) {
    errors.product_ids = `Chọn ít nhất ${MIN_COMBO_PRODUCTS} sản phẩm cho combo.`;
  }
  return errors;
}

export function comboCreatePayload(draft: ComboDraft): Record<string, unknown> {
  return {
    name: draft.name.trim(),
    kind: "combo",
    discount_type: "fixed",
    discount_value: parseComboAmount(draft.discount_amount),
    starts_at: new Date(draft.starts_at).toISOString(),
    ends_at: new Date(draft.ends_at).toISOString(),
    is_active: draft.is_active,
    product_ids: Array.from(new Set(draft.product_ids)),
  };
}

export function comboUpdatePayload(draft: ComboDraft, original: AdminPromotion): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  const name = draft.name.trim();
  const amount = parseComboAmount(draft.discount_amount);
  const startsIso = new Date(draft.starts_at).toISOString();
  const endsIso = new Date(draft.ends_at).toISOString();
  const nextIds = Array.from(new Set(draft.product_ids));
  if (name !== original.name) payload.name = name;
  if (amount !== null && amount !== original.discount_value) payload.discount_value = amount;
  if (startsIso !== new Date(original.starts_at).toISOString()) payload.starts_at = startsIso;
  if (endsIso !== new Date(original.ends_at).toISOString()) payload.ends_at = endsIso;
  if (draft.is_active !== original.is_active) payload.is_active = draft.is_active;
  const sameProducts =
    nextIds.length === original.product_ids.length &&
    nextIds.every((id, index) => id === original.product_ids[index]);
  if (!sameProducts) payload.product_ids = nextIds;
  return payload;
}

/** Map BE field errors to combo form keys (discount_value → discount_amount). */
export function comboFieldErrors(items: Array<{ field: string | null; message: string }>): ComboErrors {
  const result: ComboErrors = {};
  for (const item of items) {
    const key = item.field?.split(".")[0];
    if (key === "name" && !result.name) result.name = item.message;
    else if (key === "discount_value" && !result.discount_amount) result.discount_amount = item.message;
    else if (key === "starts_at" && !result.starts_at) result.starts_at = item.message;
    else if (key === "ends_at" && !result.ends_at) result.ends_at = item.message;
    else if (key === "product_ids" && !result.product_ids) result.product_ids = item.message;
  }
  return result;
}
