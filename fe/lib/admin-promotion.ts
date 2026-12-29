import type { AdminPromotion, AdminPromotionStatus } from "./types";

export const BASIS_POINTS_DIVISOR = 10_000;

export type PromotionStatusFilter = "all" | AdminPromotionStatus;

export type SaleDraft = {
  name: string;
  discount_percent: string;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  product_ids: number[];
};

export type SaleErrors = Partial<
  Record<"name" | "discount_percent" | "starts_at" | "ends_at" | "product_ids", string>
>;

export function toLocalDateTimeInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function percentToBasisPoints(raw: string): number | null {
  const normalized = raw.trim().replace(",", ".");
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const percent = Number(normalized);
  if (!Number.isFinite(percent)) return null;
  const bps = Math.round(percent * 100);
  if (bps < 1 || bps > BASIS_POINTS_DIVISOR) return null;
  return bps;
}

export function basisPointsToPercent(bps: number): string {
  const value = bps / 100;
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

export function formatDiscountPercent(bps: number): string {
  const value = bps / 100;
  return `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(value)}%`;
}

export function saleDraft(promotion: AdminPromotion | null, now = new Date()): SaleDraft {
  if (promotion) {
    return {
      name: promotion.name,
      discount_percent: basisPointsToPercent(promotion.discount_value),
      starts_at: toLocalDateTimeInput(promotion.starts_at),
      ends_at: toLocalDateTimeInput(promotion.ends_at),
      is_active: promotion.is_active,
      product_ids: [...promotion.product_ids],
    };
  }
  const start = new Date(now.getTime());
  start.setSeconds(0, 0);
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  return {
    name: "",
    discount_percent: "10",
    starts_at: toLocalDateTimeInput(start.toISOString()),
    ends_at: toLocalDateTimeInput(end.toISOString()),
    is_active: true,
    product_ids: [],
  };
}

export function computePromotionStatus(
  promotion: Pick<AdminPromotion, "is_active" | "starts_at" | "ends_at">,
  now: Date = new Date(),
): AdminPromotionStatus {
  if (!promotion.is_active) return "inactive";
  const start = new Date(promotion.starts_at).getTime();
  const end = new Date(promotion.ends_at).getTime();
  const current = now.getTime();
  if (current < start) return "upcoming";
  if (current > end) return "expired";
  return "active";
}

export function promotionStatusLabel(status: AdminPromotionStatus): string {
  switch (status) {
    case "active":
      return "Đang chạy";
    case "upcoming":
      return "Sắp tới";
    case "expired":
      return "Hết hạn";
    case "inactive":
      return "Tạm tắt";
  }
}

export function calculateSalePreview(originalPriceMinor: number, discountBps: number): {
  originalMinor: number;
  discountMinor: number;
  finalMinor: number;
} {
  const safeOriginal = Math.max(0, Math.trunc(originalPriceMinor));
  const safeBps = Math.max(0, Math.min(BASIS_POINTS_DIVISOR, Math.trunc(discountBps)));
  const discountMinor = Math.floor((safeOriginal * safeBps) / BASIS_POINTS_DIVISOR);
  return {
    originalMinor: safeOriginal,
    discountMinor,
    finalMinor: safeOriginal - discountMinor,
  };
}

export function validateSaleDraft(draft: SaleDraft): SaleErrors {
  const errors: SaleErrors = {};
  const name = draft.name.trim();
  if (!name || Array.from(name).length > 120) {
    errors.name = "Nhập tên đợt sale từ 1 đến 120 ký tự.";
  }

  if (percentToBasisPoints(draft.discount_percent) === null) {
    errors.discount_percent = "Nhập mức giảm từ 0,01% đến 100% (tối đa 2 chữ số thập phân).";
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

  if (draft.product_ids.length === 0) {
    errors.product_ids = "Chọn ít nhất 1 sản phẩm áp dụng.";
  }

  return errors;
}

export function saleCreatePayload(draft: SaleDraft): Record<string, unknown> {
  return {
    name: draft.name.trim(),
    discount_type: "percent",
    discount_value: percentToBasisPoints(draft.discount_percent),
    starts_at: new Date(draft.starts_at).toISOString(),
    ends_at: new Date(draft.ends_at).toISOString(),
    is_active: draft.is_active,
    product_ids: Array.from(new Set(draft.product_ids)),
  };
}

export function saleUpdatePayload(
  draft: SaleDraft,
  original: AdminPromotion,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  const trimmedName = draft.name.trim();
  const discountValue = percentToBasisPoints(draft.discount_percent);
  const startsIso = new Date(draft.starts_at).toISOString();
  const endsIso = new Date(draft.ends_at).toISOString();
  const nextIds = Array.from(new Set(draft.product_ids));
  const prevIds = original.product_ids;

  if (trimmedName !== original.name) payload.name = trimmedName;
  if (discountValue !== null && discountValue !== original.discount_value) {
    payload.discount_value = discountValue;
  }
  if (startsIso !== new Date(original.starts_at).toISOString()) {
    payload.starts_at = startsIso;
  }
  if (endsIso !== new Date(original.ends_at).toISOString()) {
    payload.ends_at = endsIso;
  }
  if (draft.is_active !== original.is_active) {
    payload.is_active = draft.is_active;
  }
  const sameProducts =
    nextIds.length === prevIds.length && nextIds.every((id, index) => id === prevIds[index]);
  if (!sameProducts) {
    payload.product_ids = nextIds;
  }
  return payload;
}

export function filterPromotions(
  items: AdminPromotion[],
  statusFilter: PromotionStatusFilter,
  query: string,
  productNameById: Map<number, string>,
  now: Date = new Date(),
): AdminPromotion[] {
  const keyword = query.trim().toLowerCase();
  return items.filter((item) => {
    const status = computePromotionStatus(item, now);
    if (statusFilter !== "all" && status !== statusFilter) return false;
    if (!keyword) return true;
    if (item.name.toLowerCase().includes(keyword)) return true;
    return item.product_ids.some((id) =>
      (productNameById.get(id) ?? "").toLowerCase().includes(keyword),
    );
  });
}

export function promotionFieldErrors(
  items: Array<{ field: string | null; message: string }>,
): SaleErrors {
  const mapped: SaleErrors = {};
  for (const item of items) {
    const raw = item.field?.split(".")[0];
    if (raw === "name" && !mapped.name) mapped.name = item.message;
    else if (raw === "discount_value" && !mapped.discount_percent) {
      mapped.discount_percent = item.message;
    } else if (raw === "starts_at" && !mapped.starts_at) mapped.starts_at = item.message;
    else if (raw === "ends_at" && !mapped.ends_at) mapped.ends_at = item.message;
    else if (raw === "product_ids" && !mapped.product_ids) mapped.product_ids = item.message;
  }
  return mapped;
}

export const MAX_FIXED_DISCOUNT_MINOR = 2_147_483_647;

export type ComboProductRef = {
  id: number;
  name: string;
  product_type: "bicycle" | "accessory";
  min_price_minor: number | null;
};

export type ComboDraft = {
  name: string;
  discount_minor: string;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  bicycle_id: number | null;
  accessory_ids: number[];
};

export type ComboErrors = Partial<
  Record<
    "name" | "discount_minor" | "starts_at" | "ends_at" | "bicycle_id" | "accessory_ids",
    string
  >
>;

export function parseFixedDiscountMinor(raw: string): number | null {
  const normalized = raw.trim();
  if (!/^\d+$/.test(normalized)) return null;
  const value = Number(normalized);
  if (!Number.isSafeInteger(value) || value < 1 || value > MAX_FIXED_DISCOUNT_MINOR) {
    return null;
  }
  return value;
}

export function splitComboProducts<T extends Pick<ComboProductRef, "id" | "product_type">>(
  productIds: number[],
  productById: Map<number, T>,
): { bicycles: T[]; accessories: T[]; unknownIds: number[] } {
  const bicycles: T[] = [];
  const accessories: T[] = [];
  const unknownIds: number[] = [];
  const seen = new Set<number>();

  for (const id of productIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    const product = productById.get(id);
    if (!product) {
      unknownIds.push(id);
    } else if (product.product_type === "bicycle") {
      bicycles.push(product);
    } else {
      accessories.push(product);
    }
  }
  return { bicycles, accessories, unknownIds };
}

export function comboDraft(
  promotion: AdminPromotion | null,
  productById: Map<number, Pick<ComboProductRef, "id" | "product_type">>,
  now = new Date(),
): ComboDraft {
  if (promotion) {
    const { bicycles, accessories } = splitComboProducts(promotion.product_ids, productById);
    const bicycleId = bicycles[0]?.id ?? null;
    const accessoryIds = accessories
      .map((item) => item.id)
      .filter((id) => id !== bicycleId);
    return {
      name: promotion.name,
      discount_minor: String(promotion.discount_value),
      starts_at: toLocalDateTimeInput(promotion.starts_at),
      ends_at: toLocalDateTimeInput(promotion.ends_at),
      is_active: promotion.is_active,
      bicycle_id: bicycleId,
      accessory_ids: accessoryIds,
    };
  }
  const start = new Date(now.getTime());
  start.setSeconds(0, 0);
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  return {
    name: "",
    discount_minor: "200000",
    starts_at: toLocalDateTimeInput(start.toISOString()),
    ends_at: toLocalDateTimeInput(end.toISOString()),
    is_active: true,
    bicycle_id: null,
    accessory_ids: [],
  };
}

export function comboProductIds(
  draft: Pick<ComboDraft, "bicycle_id" | "accessory_ids">,
): number[] {
  const result: number[] = [];
  if (draft.bicycle_id !== null && Number.isInteger(draft.bicycle_id) && draft.bicycle_id > 0) {
    result.push(draft.bicycle_id);
  }
  for (const id of draft.accessory_ids) {
    if (Number.isInteger(id) && id > 0 && !result.includes(id)) {
      result.push(id);
    }
  }
  return result;
}

export function validateComboDraft(draft: ComboDraft): ComboErrors {
  const errors: ComboErrors = {};
  const name = draft.name.trim();
  if (!name || Array.from(name).length > 120) {
    errors.name = "Nhập tên combo từ 1 đến 120 ký tự.";
  }

  if (parseFixedDiscountMinor(draft.discount_minor) === null) {
    errors.discount_minor = "Nhập mức giảm cố định là số nguyên VND từ 1 ₫ trở lên.";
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

  if (draft.bicycle_id === null || !Number.isInteger(draft.bicycle_id) || draft.bicycle_id <= 0) {
    errors.bicycle_id = "Chọn 1 xe đạp chính cho combo.";
  }

  const validAccessories = Array.from(
    new Set(draft.accessory_ids.filter((id) => id > 0 && id !== draft.bicycle_id)),
  );
  if (validAccessories.length === 0) {
    errors.accessory_ids = "Chọn ít nhất 1 phụ kiện kèm theo.";
  }

  return errors;
}

export function comboCreatePayload(draft: ComboDraft): Record<string, unknown> {
  return {
    name: draft.name.trim(),
    kind: "combo",
    discount_type: "fixed",
    discount_value: parseFixedDiscountMinor(draft.discount_minor),
    starts_at: new Date(draft.starts_at).toISOString(),
    ends_at: new Date(draft.ends_at).toISOString(),
    is_active: draft.is_active,
    product_ids: comboProductIds(draft),
    min_quantity: 1,
  };
}

export function comboUpdatePayload(
  draft: ComboDraft,
  original: AdminPromotion,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  const trimmedName = draft.name.trim();
  const discountValue = parseFixedDiscountMinor(draft.discount_minor);
  const startsIso = new Date(draft.starts_at).toISOString();
  const endsIso = new Date(draft.ends_at).toISOString();
  const nextIds = comboProductIds(draft);
  const prevIds = original.product_ids;

  if (trimmedName !== original.name) payload.name = trimmedName;
  if (discountValue !== null && discountValue !== original.discount_value) {
    payload.discount_value = discountValue;
  }
  if (startsIso !== new Date(original.starts_at).toISOString()) {
    payload.starts_at = startsIso;
  }
  if (endsIso !== new Date(original.ends_at).toISOString()) {
    payload.ends_at = endsIso;
  }
  if (draft.is_active !== original.is_active) {
    payload.is_active = draft.is_active;
  }
  const sameProducts =
    nextIds.length === prevIds.length && nextIds.every((id, index) => id === prevIds[index]);
  if (!sameProducts) {
    payload.product_ids = nextIds;
  }
  return payload;
}

export function calculateComboPreview(
  bicyclePriceMinor: number | null,
  accessoryPricesMinor: Array<number | null>,
  discountValueMinor: number,
): {
  subtotalMinor: number;
  discountMinor: number;
  finalMinor: number;
  missingPrices: number;
  exceedsSubtotal: boolean;
} {
  const allPrices = [bicyclePriceMinor, ...accessoryPricesMinor];
  let subtotalMinor = 0;
  let missingPrices = 0;
  for (const price of allPrices) {
    if (price === null || !Number.isFinite(price)) {
      missingPrices += 1;
    } else {
      subtotalMinor += Math.max(0, Math.trunc(price));
    }
  }
  const requestedDiscount = Math.max(0, Math.trunc(discountValueMinor));
  const discountMinor = Math.min(subtotalMinor, requestedDiscount);
  return {
    subtotalMinor,
    discountMinor,
    finalMinor: subtotalMinor - discountMinor,
    missingPrices,
    exceedsSubtotal: subtotalMinor > 0 && requestedDiscount > subtotalMinor,
  };
}

export function comboFieldErrors(
  items: Array<{ field: string | null; message: string }>,
): ComboErrors {
  const mapped: ComboErrors = {};
  for (const item of items) {
    const raw = item.field?.split(".")[0];
    if (raw === "name" && !mapped.name) mapped.name = item.message;
    else if (raw === "discount_value" && !mapped.discount_minor) {
      mapped.discount_minor = item.message;
    } else if (raw === "starts_at" && !mapped.starts_at) mapped.starts_at = item.message;
    else if (raw === "ends_at" && !mapped.ends_at) mapped.ends_at = item.message;
    else if (raw === "product_ids" && !mapped.accessory_ids) mapped.accessory_ids = item.message;
  }
  return mapped;
}
