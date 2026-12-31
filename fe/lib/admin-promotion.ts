import type {
  AdminNotAppliedReason,
  AdminPromotion,
  AdminPromotionDiscountType,
  AdminPromotionKind,
  AdminPromotionPreviewItem,
  AdminPromotionPreviewRequest,
  AdminPromotionStatus,
} from "./types";

export const BASIS_POINTS_DIVISOR = 10_000;
export const MAX_FIXED_DISCOUNT_MINOR = 2_147_483_647;
export const MAX_PROMOTION_TARGETS = 500;

export type PromotionStatusFilter = "all" | AdminPromotionStatus;

export type SaleDraft = {
  name: string;
  discount_percent: string;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  product_ids: number[];
  variant_ids: number[];
};

export type SaleErrors = Partial<
  Record<
    "name" | "discount_percent" | "starts_at" | "ends_at" | "product_ids" | "variant_ids",
    string
  >
>;

export function normalizePositiveIds(ids: number[]): number[] {
  const seen = new Set<number>();
  const result: number[] = [];
  for (const id of ids) {
    if (Number.isInteger(id) && id > 0 && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

export function sameIdSet(a: number[], b: number[]): boolean {
  const left = normalizePositiveIds(a).sort((x, y) => x - y);
  const right = normalizePositiveIds(b).sort((x, y) => x - y);
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

export function pruneVariantIdsForProducts(
  variantIds: number[],
  selectedProductIds: number[],
  variantProductById: Map<number, number>,
  allSelectedProductsLoaded = false,
): number[] {
  if (variantIds.length === 0) return [];
  const allowedProducts = new Set(selectedProductIds);
  if (allowedProducts.size === 0) return [];
  return normalizePositiveIds(variantIds).filter((variantId) => {
    const productId = variantProductById.get(variantId);
    if (productId === undefined) return !allSelectedProductsLoaded;
    return allowedProducts.has(productId);
  });
}

export function missingComboSkuProducts(
  comboProductIdsList: number[],
  variantIds: number[],
  variantProductById: Map<number, number>,
): number[] {
  const cleanVariants = normalizePositiveIds(variantIds);
  if (cleanVariants.length === 0) return [];
  const coveredProducts = new Set<number>();
  for (const variantId of cleanVariants) {
    const productId = variantProductById.get(variantId);
    if (productId !== undefined) coveredProducts.add(productId);
  }
  return normalizePositiveIds(comboProductIdsList).filter(
    (productId) => !coveredProducts.has(productId),
  );
}

export function toLocalDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return "";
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
      variant_ids: [...(promotion.variant_ids ?? [])],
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
    variant_ids: [],
  };
}

export function computePromotionStatus(
  promotion: Pick<AdminPromotion, "is_active" | "starts_at" | "ends_at">,
  now: Date = new Date(),
): AdminPromotionStatus {
  if (!promotion.is_active) return "inactive";
  const start = new Date(promotion.starts_at).getTime();
  const current = now.getTime();
  if (current < start) return "upcoming";
  if (promotion.ends_at !== null) {
    const end = new Date(promotion.ends_at).getTime();
    if (!Number.isNaN(end) && current > end) return "expired";
  }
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

export function promotionKindLabel(kind: AdminPromotionKind): string {
  switch (kind) {
    case "sale":
      return "Sale theo đợt";
    case "combo":
      return "Combo ưu đãi";
    case "vip":
      return "Ưu đãi VIP";
  }
}

export function notAppliedReasonLabel(reason: AdminNotAppliedReason): string {
  switch (reason) {
    case "vip_tier_not_reached":
      return "Khách chưa đạt hạng VIP yêu cầu";
    case "combo_products_missing":
      return "Giỏ hàng chưa đủ sản phẩm của combo";
    case "no_eligible_items":
      return "Không có SKU hoặc sản phẩm áp dụng trong giỏ";
    case "lower_than_selected":
      return "Mức giảm thấp hơn ưu đãi tốt nhất được chọn";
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

  const productIds = normalizePositiveIds(draft.product_ids);
  if (productIds.length === 0) {
    errors.product_ids = "Chọn ít nhất 1 sản phẩm áp dụng.";
  } else if (productIds.length > MAX_PROMOTION_TARGETS) {
    errors.product_ids = `Tối đa ${MAX_PROMOTION_TARGETS} sản phẩm trong một ưu đãi.`;
  }

  const variantIds = normalizePositiveIds(draft.variant_ids);
  if (variantIds.length > MAX_PROMOTION_TARGETS) {
    errors.variant_ids = `Tối đa ${MAX_PROMOTION_TARGETS} SKU được chọn trong một ưu đãi.`;
  }

  return errors;
}

export function saleCreatePayload(draft: SaleDraft): Record<string, unknown> {
  return {
    name: draft.name.trim(),
    kind: "sale",
    discount_type: "percent",
    discount_value: percentToBasisPoints(draft.discount_percent),
    starts_at: new Date(draft.starts_at).toISOString(),
    ends_at: new Date(draft.ends_at).toISOString(),
    is_active: draft.is_active,
    product_ids: normalizePositiveIds(draft.product_ids),
    variant_ids: normalizePositiveIds(draft.variant_ids),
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
  const endsIso = draft.ends_at ? new Date(draft.ends_at).toISOString() : null;
  const originalEndsIso = original.ends_at ? new Date(original.ends_at).toISOString() : null;
  const nextIds = normalizePositiveIds(draft.product_ids);
  const prevIds = original.product_ids;
  const nextVariantIds = normalizePositiveIds(draft.variant_ids);
  const prevVariantIds = original.variant_ids ?? [];

  if (trimmedName !== original.name) payload.name = trimmedName;
  if (discountValue !== null && discountValue !== original.discount_value) {
    payload.discount_value = discountValue;
  }
  const startsUnchanged = draft.starts_at === toLocalDateTimeInput(original.starts_at);
  if (!startsUnchanged && startsIso !== new Date(original.starts_at).toISOString()) {
    payload.starts_at = startsIso;
  }
  const endsUnchanged =
    original.ends_at !== null && draft.ends_at === toLocalDateTimeInput(original.ends_at);
  if (!endsUnchanged && endsIso !== null && endsIso !== originalEndsIso) {
    payload.ends_at = endsIso;
  }
  if (draft.is_active !== original.is_active) {
    payload.is_active = draft.is_active;
  }
  if (!sameIdSet(nextIds, prevIds)) {
    payload.product_ids = nextIds;
  }
  if (!sameIdSet(nextVariantIds, prevVariantIds)) {
    payload.variant_ids = nextVariantIds;
  }
  return payload;
}

export function filterPromotions(
  items: AdminPromotion[],
  statusFilter: PromotionStatusFilter,
  query: string,
  productNameById: Map<number, string>,
  now: Date = new Date(),
  vipTierCodeById?: Map<number, string>,
): AdminPromotion[] {
  const keyword = query.trim().toLowerCase();
  return items.filter((item) => {
    const status = computePromotionStatus(item, now);
    if (statusFilter !== "all" && status !== statusFilter) return false;
    if (!keyword) return true;
    if (item.name.toLowerCase().includes(keyword)) return true;
    if (item.vip_tier_id && vipTierCodeById) {
      const code = vipTierCodeById.get(item.vip_tier_id) ?? "";
      if (code.toLowerCase().includes(keyword)) return true;
    }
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
    else if (raw === "variant_ids" && !mapped.variant_ids) mapped.variant_ids = item.message;
  }
  return mapped;
}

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
  variant_ids: number[];
};

export type ComboErrors = Partial<
  Record<
    | "name"
    | "discount_minor"
    | "starts_at"
    | "ends_at"
    | "bicycle_id"
    | "accessory_ids"
    | "variant_ids",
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
      variant_ids: [...(promotion.variant_ids ?? [])],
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
    variant_ids: [],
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
  } else if (validAccessories.length + 1 > MAX_PROMOTION_TARGETS) {
    errors.accessory_ids = `Tối đa ${MAX_PROMOTION_TARGETS} sản phẩm trong một combo.`;
  }

  if (normalizePositiveIds(draft.variant_ids).length > MAX_PROMOTION_TARGETS) {
    errors.variant_ids = `Tối đa ${MAX_PROMOTION_TARGETS} SKU được chọn trong một ưu đãi.`;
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
    variant_ids: normalizePositiveIds(draft.variant_ids),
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
  const endsIso = draft.ends_at ? new Date(draft.ends_at).toISOString() : null;
  const originalEndsIso = original.ends_at ? new Date(original.ends_at).toISOString() : null;
  const nextIds = comboProductIds(draft);
  const prevIds = original.product_ids;
  const nextVariantIds = normalizePositiveIds(draft.variant_ids);
  const prevVariantIds = original.variant_ids ?? [];

  if (trimmedName !== original.name) payload.name = trimmedName;
  if (discountValue !== null && discountValue !== original.discount_value) {
    payload.discount_value = discountValue;
  }
  const startsUnchanged = draft.starts_at === toLocalDateTimeInput(original.starts_at);
  if (!startsUnchanged && startsIso !== new Date(original.starts_at).toISOString()) {
    payload.starts_at = startsIso;
  }
  const endsUnchanged =
    original.ends_at !== null && draft.ends_at === toLocalDateTimeInput(original.ends_at);
  if (!endsUnchanged && endsIso !== null && endsIso !== originalEndsIso) {
    payload.ends_at = endsIso;
  }
  if (draft.is_active !== original.is_active) {
    payload.is_active = draft.is_active;
  }
  if (!sameIdSet(nextIds, prevIds)) {
    payload.product_ids = nextIds;
  }
  if (!sameIdSet(nextVariantIds, prevVariantIds)) {
    payload.variant_ids = nextVariantIds;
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
    else if (raw === "variant_ids" && !mapped.variant_ids) mapped.variant_ids = item.message;
  }
  return mapped;
}

// ============================================================
// VIP Promotions (kind = "vip", vip_tier_id, optional product/SKU scope)
// ============================================================

export type VipDraft = {
  name: string;
  vip_tier_id: number | null;
  discount_type: AdminPromotionDiscountType;
  discount_value_input: string;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  scope_mode: "all" | "targeted";
  product_ids: number[];
  variant_ids: number[];
};

export type VipErrors = Partial<
  Record<
    | "name"
    | "vip_tier_id"
    | "discount_value_input"
    | "starts_at"
    | "ends_at"
    | "product_ids"
    | "variant_ids",
    string
  >
>;

export function vipDraft(
  promotion: AdminPromotion | null,
  defaultTierId: number | null = null,
  now = new Date(),
): VipDraft {
  if (promotion) {
    const hasProducts = promotion.product_ids.length > 0;
    return {
      name: promotion.name,
      vip_tier_id: promotion.vip_tier_id ?? defaultTierId,
      discount_type: promotion.discount_type,
      discount_value_input:
        promotion.discount_type === "percent"
          ? basisPointsToPercent(promotion.discount_value)
          : String(promotion.discount_value),
      starts_at: toLocalDateTimeInput(promotion.starts_at),
      ends_at: toLocalDateTimeInput(promotion.ends_at),
      is_active: promotion.is_active,
      scope_mode: hasProducts ? "targeted" : "all",
      product_ids: [...promotion.product_ids],
      variant_ids: [...(promotion.variant_ids ?? [])],
    };
  }
  const start = new Date(now.getTime());
  start.setSeconds(0, 0);
  const end = new Date(start.getTime() + 30 * 24 * 60 * 60 * 1000);
  return {
    name: "",
    vip_tier_id: defaultTierId,
    discount_type: "percent",
    discount_value_input: "5",
    starts_at: toLocalDateTimeInput(start.toISOString()),
    ends_at: toLocalDateTimeInput(end.toISOString()),
    is_active: true,
    scope_mode: "all",
    product_ids: [],
    variant_ids: [],
  };
}

export function parseVipDiscountValue(
  discountType: AdminPromotionDiscountType,
  raw: string,
): number | null {
  return discountType === "percent"
    ? percentToBasisPoints(raw)
    : parseFixedDiscountMinor(raw);
}

export function validateVipDraft(
  draft: VipDraft,
  options?: { isEditing?: boolean; originalEndsAt?: string | null },
): VipErrors {
  const errors: VipErrors = {};
  const name = draft.name.trim();
  if (!name || Array.from(name).length > 120) {
    errors.name = "Nhập tên ưu đãi VIP từ 1 đến 120 ký tự.";
  }

  if (draft.vip_tier_id === null || !Number.isInteger(draft.vip_tier_id) || draft.vip_tier_id <= 0) {
    errors.vip_tier_id = "Chọn hạng VIP áp dụng.";
  }

  if (parseVipDiscountValue(draft.discount_type, draft.discount_value_input) === null) {
    errors.discount_value_input =
      draft.discount_type === "percent"
        ? "Nhập mức giảm từ 0,01% đến 100% (tối đa 2 chữ số thập phân)."
        : "Nhập mức giảm cố định là số nguyên VND từ 1 ₫ trở lên.";
  }

  const startDate = draft.starts_at ? new Date(draft.starts_at) : null;
  if (!startDate || Number.isNaN(startDate.getTime())) {
    errors.starts_at = "Chọn thời gian bắt đầu hợp lệ.";
  }

  const allowOpenEnded = Boolean(options?.isEditing && options?.originalEndsAt === null);
  const endDate = draft.ends_at ? new Date(draft.ends_at) : null;
  if (!draft.ends_at) {
    if (!allowOpenEnded) {
      errors.ends_at = "Chọn thời gian kết thúc hợp lệ.";
    }
  } else if (!endDate || Number.isNaN(endDate.getTime())) {
    errors.ends_at = "Chọn thời gian kết thúc hợp lệ.";
  } else if (startDate && !Number.isNaN(startDate.getTime()) && endDate.getTime() <= startDate.getTime()) {
    errors.ends_at = "Thời gian kết thúc phải sau thời gian bắt đầu.";
  }

  if (draft.scope_mode === "targeted") {
    const productIds = normalizePositiveIds(draft.product_ids);
    if (productIds.length === 0) {
      errors.product_ids = "Chọn ít nhất 1 sản phẩm hoặc chuyển sang áp dụng toàn bộ cửa hàng.";
    } else if (productIds.length > MAX_PROMOTION_TARGETS) {
      errors.product_ids = `Tối đa ${MAX_PROMOTION_TARGETS} sản phẩm trong một ưu đãi.`;
    }
    if (normalizePositiveIds(draft.variant_ids).length > MAX_PROMOTION_TARGETS) {
      errors.variant_ids = `Tối đa ${MAX_PROMOTION_TARGETS} SKU được chọn trong một ưu đãi.`;
    }
  }

  return errors;
}

export function vipCreatePayload(draft: VipDraft): Record<string, unknown> {
  const productIds = draft.scope_mode === "targeted" ? normalizePositiveIds(draft.product_ids) : [];
  const variantIds =
    draft.scope_mode === "targeted" && productIds.length > 0
      ? normalizePositiveIds(draft.variant_ids)
      : [];
  return {
    name: draft.name.trim(),
    kind: "vip",
    vip_tier_id: draft.vip_tier_id,
    discount_type: draft.discount_type,
    discount_value: parseVipDiscountValue(draft.discount_type, draft.discount_value_input),
    starts_at: new Date(draft.starts_at).toISOString(),
    ends_at: new Date(draft.ends_at).toISOString(),
    is_active: draft.is_active,
    product_ids: productIds,
    variant_ids: variantIds,
    min_quantity: 1,
  };
}

export function vipUpdatePayload(
  draft: VipDraft,
  original: AdminPromotion,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  const trimmedName = draft.name.trim();
  const discountValue = parseVipDiscountValue(original.discount_type, draft.discount_value_input);
  const startsIso = new Date(draft.starts_at).toISOString();
  const endsIso = draft.ends_at ? new Date(draft.ends_at).toISOString() : null;
  const originalEndsIso = original.ends_at ? new Date(original.ends_at).toISOString() : null;
  const nextProductIds =
    draft.scope_mode === "targeted" ? normalizePositiveIds(draft.product_ids) : [];
  const nextVariantIds =
    draft.scope_mode === "targeted" && nextProductIds.length > 0
      ? normalizePositiveIds(draft.variant_ids)
      : [];
  const prevProductIds = original.product_ids;
  const prevVariantIds = original.variant_ids ?? [];

  if (trimmedName !== original.name) payload.name = trimmedName;
  if (draft.vip_tier_id !== null && draft.vip_tier_id !== (original.vip_tier_id ?? null)) {
    payload.vip_tier_id = draft.vip_tier_id;
  }
  if (discountValue !== null && discountValue !== original.discount_value) {
    payload.discount_value = discountValue;
  }
  const startsUnchanged = draft.starts_at === toLocalDateTimeInput(original.starts_at);
  if (!startsUnchanged && startsIso !== new Date(original.starts_at).toISOString()) {
    payload.starts_at = startsIso;
  }
  const endsUnchanged =
    original.ends_at !== null && draft.ends_at === toLocalDateTimeInput(original.ends_at);
  if (!endsUnchanged && endsIso !== null && endsIso !== originalEndsIso) {
    payload.ends_at = endsIso;
  }
  if (draft.is_active !== original.is_active) {
    payload.is_active = draft.is_active;
  }
  if (!sameIdSet(nextProductIds, prevProductIds)) {
    payload.product_ids = nextProductIds;
  }
  if (!sameIdSet(nextVariantIds, prevVariantIds)) {
    payload.variant_ids = nextVariantIds;
  }
  return payload;
}

export function calculateVipPreview(
  sampleSubtotalMinor: number,
  discountType: AdminPromotionDiscountType,
  discountValue: number,
): {
  subtotalMinor: number;
  discountMinor: number;
  finalMinor: number;
} {
  const safeSubtotal = Math.max(0, Math.trunc(sampleSubtotalMinor));
  const discountMinor =
    discountType === "percent"
      ? Math.floor(
          (safeSubtotal * Math.max(0, Math.min(BASIS_POINTS_DIVISOR, Math.trunc(discountValue)))) /
            BASIS_POINTS_DIVISOR,
        )
      : Math.min(safeSubtotal, Math.max(0, Math.trunc(discountValue)));
  return {
    subtotalMinor: safeSubtotal,
    discountMinor,
    finalMinor: safeSubtotal - discountMinor,
  };
}

export function vipFieldErrors(
  items: Array<{ field: string | null; message: string }>,
): VipErrors {
  const mapped: VipErrors = {};
  for (const item of items) {
    const raw = item.field?.split(".")[0];
    if (raw === "name" && !mapped.name) mapped.name = item.message;
    else if (raw === "vip_tier_id" && !mapped.vip_tier_id) mapped.vip_tier_id = item.message;
    else if (raw === "discount_value" && !mapped.discount_value_input) {
      mapped.discount_value_input = item.message;
    } else if (raw === "starts_at" && !mapped.starts_at) mapped.starts_at = item.message;
    else if (raw === "ends_at" && !mapped.ends_at) mapped.ends_at = item.message;
    else if (raw === "product_ids" && !mapped.product_ids) mapped.product_ids = item.message;
    else if (raw === "variant_ids" && !mapped.variant_ids) mapped.variant_ids = item.message;
  }
  return mapped;
}

// ============================================================
// Server Promotion Preview Simulator (POST /admin/promotions/preview)
// ============================================================

export function validatePromotionPreviewInput(
  customerId: number | null,
  items: AdminPromotionPreviewItem[],
): string | null {
  if (customerId === null || !Number.isInteger(customerId) || customerId <= 0) {
    return "Chọn một khách hàng để mô phỏng tính ưu đãi.";
  }
  if (items.length === 0) {
    return "Thêm ít nhất 1 SKU vào giỏ mô phỏng.";
  }
  if (items.length > MAX_PROMOTION_TARGETS) {
    return `Giỏ mô phỏng hỗ trợ tối đa ${MAX_PROMOTION_TARGETS} SKU.`;
  }
  const seen = new Set<number>();
  for (const item of items) {
    if (!Number.isInteger(item.variant_id) || item.variant_id <= 0) {
      return "Mã SKU trong giỏ mô phỏng không hợp lệ.";
    }
    if (seen.has(item.variant_id)) {
      return "Không được chọn trùng cùng một SKU trong giỏ mô phỏng.";
    }
    seen.add(item.variant_id);
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10_000) {
      return "Số lượng mỗi SKU phải là số nguyên từ 1 đến 10.000.";
    }
  }
  return null;
}

export function buildPromotionPreviewPayload(
  customerId: number,
  items: AdminPromotionPreviewItem[],
): AdminPromotionPreviewRequest {
  return {
    customer_id: customerId,
    items: items.map((item) => ({
      variant_id: item.variant_id,
      quantity: Math.max(1, Math.trunc(item.quantity)),
    })),
  };
}
