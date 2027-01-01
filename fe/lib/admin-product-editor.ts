import type {
  AdminProduct,
  AdminProductAtomicPayload,
  AdminProductEditorData,
  AdminVariant,
} from "./types";

const COLOR_AXIS_NAME = "Màu sắc";
const SIZE_AXIS_NAME = "Size";

const COLOR_AXIS_ALIASES = new Set([
  "màu sắc",
  "mau sac",
  "màu",
  "mau",
  "color",
  "colour",
]);

const SIZE_AXIS_ALIASES = new Set([
  "size",
  "kích cỡ",
  "kich co",
  "kích thước",
  "kich thuoc",
  "cỡ",
  "co",
  "cỡ khung",
]);

const COLOR_SWATCH_MAP: Array<[RegExp, string]> = [
  [/xanh thông|emerald|forest|pine|moss|sage|jade|trail|green/i, "#047857"],
  [/mint|seafoam|celeste|teal/i, "#10B981"],
  [/đen|xám than|obsidian|matte black|stealth|carbon|graphite|charcoal|black/i, "#1E293B"],
  [/trắng phấn|glacier|pearl|chalk|ivory|snow|white/i, "#F8FAFC"],
  [/xám đá|silver|alloy|titanium|chrome|raw|grey|gray|slate|ash/i, "#94A3B8"],
  [/sand|desert|khaki|tan|beige|champagne/i, "#D6C5A9"],
  [/crimson|red|scarlet|ruby|burgundy|maroon/i, "#DC2626"],
  [/cobalt|navy|ocean|indigo|midnight|blue|azure/i, "#1D4ED8"],
  [/amber|gold|ochre|copper|bronze|terracotta|orange|sunset/i, "#D97706"],
  [/olive|army|camo/i, "#4D7C0F"],
  [/violet|purple|plum/i, "#7C3AED"],
  [/yellow|volt|lime/i, "#CA8A04"],
  [/xanh (lá|rêu|ngọc)/i, "#16A34A"],
  [/xanh/i, "#2563EB"],
  [/đỏ/i, "#DC2626"],
  [/cam/i, "#F97316"],
  [/vàng/i, "#FACC15"],
  [/hồng/i, "#F472B6"],
  [/tím/i, "#7C3AED"],
  [/nâu/i, "#92400E"],
  [/trắng/i, "#F8FAFC"],
  [/bạc|xám/i, "#94A3B8"],
];

function isColorAxisName(axisName: string): boolean {
  return COLOR_AXIS_ALIASES.has(axisName.trim().normalize("NFC").toLowerCase());
}

function isSizeAxisName(axisName: string): boolean {
  return SIZE_AXIS_ALIASES.has(axisName.trim().normalize("NFC").toLowerCase());
}

function normalizeHexColor(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [r, g, b] = trimmed.slice(1).split("");
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return null;
}

function resolveColorHex(colorName: string | null | undefined, explicitHex?: string | null): string {
  const validHex = normalizeHexColor(explicitHex);
  if (validHex) return validHex;
  if (colorName) {
    for (const [pattern, hex] of COLOR_SWATCH_MAP) {
      if (pattern.test(colorName)) return hex;
    }
  }
  return "#64748B";
}

function slugifyToken(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function extractVariantOptions(source: {
  options?: Record<string, string> | null;
  color?: string | null;
  size?: string | null;
}): Record<string, string> {
  const result: Record<string, string> = {};
  if (source.options && typeof source.options === "object") {
    for (const [rawKey, rawVal] of Object.entries(source.options)) {
      const key = rawKey.trim();
      const value = typeof rawVal === "string" ? rawVal.trim() : String(rawVal ?? "").trim();
      if (key && value) result[key] = value;
    }
  }
  if (!Object.keys(result).some(isColorAxisName) && source.color?.trim()) {
    result[COLOR_AXIS_NAME] = source.color.trim();
  }
  if (!Object.keys(result).some(isSizeAxisName) && source.size?.trim()) {
    result[SIZE_AXIS_NAME] = source.size.trim();
  }
  return result;
}

export const MAX_VARIANT_COMBINATIONS = 500;
export const MAX_AXES = 8;
export const MAX_VARIANT_IMAGES = 20;

function normalizeAxisName(name: string): string {
  const normalized = name.trim().normalize("NFC");
  if (isColorAxisName(normalized)) return COLOR_AXIS_NAME;
  if (isSizeAxisName(normalized)) return SIZE_AXIS_NAME;
  return normalized;
}

export const AXIS_PRESETS: Array<{ name: string; samples: string[] }> = [
  { name: COLOR_AXIS_NAME, samples: ["Đen", "Trắng", "Đỏ", "Xanh dương", "Cam"] },
  { name: SIZE_AXIS_NAME, samples: ["XS", "S", "M", "L", "XL"] },
  { name: "Pin", samples: ["36V 10Ah", "48V 15Ah", "48V 20Ah"] },
  { name: "Phiên bản", samples: ["Tiêu chuẩn", "Pro", "Carbon"] },
  { name: "Cỡ bánh", samples: ["26 inch", "27.5 inch", "29 inch", "700c"] },
];

export type OptionAxisDraft = {
  id: string;
  name: string;
  values: string[];
};

export type EditorVariantRow = {
  localKey: string;
  id?: number;
  sku: string;
  options: Record<string, string>;
  color_hex: string | null;
  image_urls: string[];
  unit_price_minor: string;
  on_hand: string;
  is_active: boolean;
  reserved?: number;
  has_orders?: boolean;
};

export type ColorMediaMeta = {
  hex: string;
  image_urls: string[];
};

export type AtomicProductDraft = {
  product_type: "bicycle" | "accessory";
  name: string;
  slug: string;
  category_id: string;
  brand_id: string;
  is_active: boolean;
  short_description: string;
  description: string;
  image_urls: string[];
  frame_material: string;
  brake_type: string;
  wheel_size_inches: string;
  gear_count: string;
  default_price_minor: string;
  default_on_hand: string;
  version?: number;
  axes: OptionAxisDraft[];
  colorMeta: Record<string, ColorMediaMeta>;
  variants: EditorVariantRow[];
  deleted_variant_ids: number[];
};

export type AtomicProductValidation = {
  fields: Partial<Record<keyof AtomicProductDraft, string>>;
  variantErrors: Record<string, Partial<Record<keyof EditorVariantRow, string>>>;
  summaryErrors: string[];
};

export function canonicalOptionsKey(options: Record<string, string>): string {
  return JSON.stringify(
    Object.entries(options)
      .map(([k, v]) => [normalizeAxisName(k).toLowerCase(), v.trim().normalize("NFC").toLowerCase()] as const)
      .filter(([k, v]) => Boolean(k && v))
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}

function skuSegment(value: string, maxLen = 10): string {
  const clean = slugifyToken(value).replace(/-/g, "").toUpperCase();
  return (clean || "OPT").slice(0, maxLen);
}

export function generateSkuForOptions(
  productSlug: string,
  options: Record<string, string>,
  existingSkus: Set<string>,
  fallbackIndex = 1,
): string {
  const prefix = skuSegment(productSlug || "CYCLEGO", 14);
  const parts = Object.values(options)
    .map((v) => skuSegment(v, 8))
    .filter(Boolean);
  const base = parts.length > 0 ? `${prefix}-${parts.join("-")}` : `${prefix}-${fallbackIndex}`;
  let candidate = base.slice(0, 64);
  let suffix = 2;
  while (existingSkus.has(candidate.toUpperCase())) {
    const tail = `-${suffix}`;
    candidate = `${base.slice(0, 64 - tail.length)}${tail}`;
    suffix += 1;
  }
  existingSkus.add(candidate.toUpperCase());
  return candidate;
}

export function estimateCombinationCount(axes: readonly OptionAxisDraft[]): number {
  const active = axes
    .map((axis) => ({
      name: axis.name.trim(),
      values: [...new Set(axis.values.map((v) => v.trim()).filter(Boolean))],
    }))
    .filter((axis) => axis.name && axis.values.length > 0);
  if (active.length === 0) return 0;
  return active.reduce((acc, axis) => acc * axis.values.length, 1);
}

export function pickNextUnusedOptions(
  axes: readonly OptionAxisDraft[],
  existingVariants: readonly Pick<EditorVariantRow, "options">[],
): { options: Record<string, string>; exhausted: boolean } {
  const activeAxes = axes
    .map((axis) => ({
      name: normalizeAxisName(axis.name),
      values: [...new Set(axis.values.map((v) => v.trim().normalize("NFC")).filter(Boolean))],
    }))
    .filter((axis) => axis.name && axis.values.length > 0);

  if (activeAxes.length === 0) return { options: {}, exhausted: false };

  const existingKeys = new Set(existingVariants.map((row) => canonicalOptionsKey(row.options)));
  const current: Record<string, string> = {};

  function search(index: number): Record<string, string> | null {
    if (index === activeAxes.length) {
      return existingKeys.has(canonicalOptionsKey(current)) ? null : { ...current };
    }
    const axis = activeAxes[index];
    for (const value of axis.values) {
      current[axis.name] = value;
      const found = search(index + 1);
      if (found) return found;
    }
    return null;
  }

  const unused = search(0);
  if (unused) return { options: unused, exhausted: false };

  const fallback: Record<string, string> = {};
  for (const axis of activeAxes) fallback[axis.name] = axis.values[0];
  return { options: fallback, exhausted: true };
}

export function getColorFromOptions(options: Record<string, string>): string | null {
  for (const [axis, value] of Object.entries(options)) {
    if (isColorAxisName(axis) && value.trim()) return value.trim();
  }
  return null;
}

export type GenerateResult =
  | {
      ok: true;
      variants: EditorVariantRow[];
      deleted_variant_ids: number[];
      preservedCount: number;
      createdCount: number;
    }
  | {
      ok: false;
      reason: "no-axes" | "exceeds-limit" | "invalid-axes";
      totalCount: number;
      message: string;
    };

/**
 * Generates Cartesian product combinations from arbitrary axes (up to 500),
 * preserving existing SKU IDs, prices, stocks, images, and active flags whenever
 * the canonical option combination matches an existing variant.
 */
export function generateVariantCombinations(params: {
  axes: readonly OptionAxisDraft[];
  existingVariants: readonly EditorVariantRow[];
  existingDeletedIds: readonly number[];
  productSlug: string;
  defaultPriceMinor: string;
  defaultOnHand: string;
  colorMeta: Record<string, ColorMediaMeta>;
}): GenerateResult {
  const activeAxes = params.axes
    .map((axis) => ({
      name: normalizeAxisName(axis.name),
      values: [...new Set(axis.values.map((v) => v.trim()).filter(Boolean))],
    }))
    .filter((axis) => axis.name && axis.values.length > 0);

  if (new Set(activeAxes.map((axis) => axis.name.toLowerCase())).size !== activeAxes.length) {
    return {
      ok: false,
      reason: "invalid-axes",
      totalCount: 0,
      message: "Tên nhóm phân loại bị trùng (kể cả các tên khác của Màu sắc hoặc Size).",
    };
  }

  if (activeAxes.length === 0) {
    return {
      ok: false,
      reason: "no-axes",
      totalCount: 0,
      message: "Thêm ít nhất 1 nhóm phân loại có giá trị trước khi tạo tổ hợp.",
    };
  }

  const totalCount = activeAxes.reduce((acc, axis) => acc * axis.values.length, 1);
  if (totalCount > MAX_VARIANT_COMBINATIONS) {
    return {
      ok: false,
      reason: "exceeds-limit",
      totalCount,
      message: `Số tổ hợp (${totalCount}) vượt quá giới hạn tối đa ${MAX_VARIANT_COMBINATIONS} biến thể. Vui lòng giảm bớt giá trị phân loại.`,
    };
  }

  // Build Cartesian product
  let combos: Array<Record<string, string>> = [{}];
  for (const axis of activeAxes) {
    const next: Array<Record<string, string>> = [];
    for (const prefix of combos) {
      for (const value of axis.values) {
        next.push({ ...prefix, [axis.name]: value });
      }
    }
    combos = next;
  }

  // Index existing variants by canonical option key so existing SKU IDs are preserved
  const existingByKey = new Map<string, EditorVariantRow>();
  for (const row of params.existingVariants) {
    const key = canonicalOptionsKey(row.options);
    if (key && !existingByKey.has(key)) {
      existingByKey.set(key, row);
    }
  }

  const usedSkus = new Set<string>();
  const keptExistingIds = new Set<number>();
  let preservedCount = 0;
  let createdCount = 0;

  // First pass: reserve SKUs of matched existing variants so newly created ones never collide
  for (const combo of combos) {
    const match = existingByKey.get(canonicalOptionsKey(combo));
    if (match?.sku.trim()) {
      usedSkus.add(match.sku.trim().toUpperCase());
    }
  }

  const nextVariants: EditorVariantRow[] = combos.map((combo, index) => {
    const key = canonicalOptionsKey(combo);
    const match = existingByKey.get(key);
    const colorValue = getColorFromOptions(combo);
    const colorInfo = colorValue ? params.colorMeta[colorValue] : undefined;
    const resolvedHex = colorValue
      ? normalizeHexColor(colorInfo?.hex) ??
        normalizeHexColor(match?.color_hex) ??
        resolveColorHex(colorValue)
      : null;

    if (match) {
      preservedCount += 1;
      if (match.id !== undefined) keptExistingIds.add(match.id);
      const mergedImages =
        match.image_urls.length > 0
          ? match.image_urls
          : colorInfo?.image_urls
            ? [...colorInfo.image_urls]
            : [];
      return {
        ...match,
        options: combo,
        color_hex: resolvedHex,
        image_urls: mergedImages,
      };
    }

    createdCount += 1;
    const sku = generateSkuForOptions(params.productSlug, combo, usedSkus, index + 1);
    return {
      localKey: `var-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
      sku,
      options: combo,
      color_hex: resolvedHex,
      image_urls: colorInfo?.image_urls ? [...colorInfo.image_urls] : [],
      unit_price_minor: params.defaultPriceMinor.trim(),
      on_hand: params.defaultOnHand.trim() || "0",
      is_active: true,
    };
  });

  // Track deleted existing IDs (and un-delete any ID that was regenerated)
  const deletedSet = new Set<number>(params.existingDeletedIds);
  for (const row of params.existingVariants) {
    if (row.id !== undefined && !keptExistingIds.has(row.id)) {
      deletedSet.add(row.id);
    }
  }
  for (const id of keptExistingIds) {
    deletedSet.delete(id);
  }

  return {
    ok: true,
    variants: nextVariants,
    deleted_variant_ids: [...deletedSet],
    preservedCount,
    createdCount,
  };
}

export function applyBulkVariantUpdate(
  variants: readonly EditorVariantRow[],
  targetKeys: ReadonlySet<string> | null,
  patch: {
    unit_price_minor?: string;
    on_hand?: string;
    is_active?: boolean;
  },
): EditorVariantRow[] {
  return variants.map((row) => {
    if (targetKeys !== null && !targetKeys.has(row.localKey)) {
      return row;
    }
    return {
      ...row,
      ...(patch.unit_price_minor !== undefined && patch.unit_price_minor.trim() !== ""
        ? { unit_price_minor: patch.unit_price_minor.trim() }
        : {}),
      ...(patch.on_hand !== undefined && patch.on_hand.trim() !== ""
        ? { on_hand: patch.on_hand.trim() }
        : {}),
      ...(patch.is_active !== undefined ? { is_active: patch.is_active } : {}),
    };
  });
}

export function applyColorImagesToVariants(
  variants: readonly EditorVariantRow[],
  colorValue: string,
  imageUrls: string[],
  hex?: string,
  previousImageUrls?: readonly string[],
): EditorVariantRow[] {
  const cleanHex = hex ? normalizeHexColor(hex) : null;
  return variants.map((row) => {
    const rowColor = getColorFromOptions(row.options);
    if (rowColor !== colorValue) return row;
    return {
      ...row,
      // Automatic sync changes shared color photos only. Explicit Apply replaces all.
      image_urls: previousImageUrls === undefined
        ? [...imageUrls]
        : [...new Set([
            ...row.image_urls.filter((url) => !previousImageUrls.includes(url) || imageUrls.includes(url)),
            ...imageUrls.filter((url) => !previousImageUrls.includes(url)),
          ])],
      ...(cleanHex ? { color_hex: cleanHex } : {}),
    };
  });
}

export function createEmptyProductDraft(): AtomicProductDraft {
  return {
    product_type: "bicycle",
    name: "",
    slug: "",
    category_id: "",
    brand_id: "",
    is_active: true,
    short_description: "",
    description: "",
    image_urls: [],
    frame_material: "",
    brake_type: "",
    wheel_size_inches: "",
    gear_count: "",
    default_price_minor: "",
    default_on_hand: "5",
    axes: [
      { id: "axis-color", name: COLOR_AXIS_NAME, values: [] },
      { id: "axis-size", name: SIZE_AXIS_NAME, values: [] },
    ],
    colorMeta: {},
    variants: [],
    deleted_variant_ids: [],
  };
}

export function hydrateDraftFromEditorData(data: AdminProductEditorData): AtomicProductDraft {
  const axisMap = new Map<string, Set<string>>();
  const colorMeta: Record<string, ColorMediaMeta> = {};

  const variants: EditorVariantRow[] = (data.variants ?? []).map((variant, index) => {
    const options = extractVariantOptions(variant);
    for (const [axis, value] of Object.entries(options)) {
      if (!axisMap.has(axis)) axisMap.set(axis, new Set());
      axisMap.get(axis)!.add(value);
    }
    const colorValue = getColorFromOptions(options);
    const resolvedHex = colorValue
      ? normalizeHexColor(variant.color_hex) ?? resolveColorHex(colorValue)
      : null;

    if (colorValue) {
      const existingMeta = colorMeta[colorValue];
      const variantImages = Array.isArray(variant.image_urls) ? variant.image_urls.filter(Boolean) : [];
      if (!existingMeta) {
        colorMeta[colorValue] = {
          hex: resolvedHex ?? resolveColorHex(colorValue),
          image_urls: [...variantImages],
        };
      } else {
        // Only photos shared by every SKU of this color can safely be synchronized.
        existingMeta.image_urls = existingMeta.image_urls.filter((url) => variantImages.includes(url));
      }
    }

    return {
      localKey: variant.id !== undefined ? `id-${variant.id}` : `idx-${index}`,
      id: variant.id,
      sku: variant.sku ?? "",
      options,
      color_hex: resolvedHex,
      image_urls: Array.isArray(variant.image_urls) ? variant.image_urls.filter(Boolean) : [],
      unit_price_minor: String(variant.unit_price_minor ?? 0),
      on_hand: String(variant.on_hand ?? 0),
      is_active: variant.is_active ?? true,
      reserved: variant.reserved,
      has_orders: variant.has_orders,
    };
  });

  const axes: OptionAxisDraft[] =
    axisMap.size > 0
      ? [...axisMap.entries()].map(([name, values], idx) => ({
          id: `axis-${idx}-${slugifyToken(name) || idx}`,
          name,
          values: [...values],
        }))
      : [
          { id: "axis-color", name: COLOR_AXIS_NAME, values: [] },
          { id: "axis-size", name: SIZE_AXIS_NAME, values: [] },
        ];

  const firstPrice = variants[0]?.unit_price_minor ?? "";
  const categoryId = data.category_id ?? data.category?.id;
  const brandId = data.brand_id ?? data.brand?.id ?? null;

  return {
    product_type: data.product_type,
    name: data.name ?? "",
    slug: data.slug ?? "",
    category_id: categoryId ? String(categoryId) : "",
    brand_id: brandId ? String(brandId) : "",
    is_active: data.is_active ?? true,
    short_description: data.short_description ?? "",
    description: data.description ?? "",
    image_urls: Array.isArray(data.image_urls) ? [...data.image_urls] : [],
    frame_material: data.bicycle_specs?.frame_material ?? "",
    brake_type: data.bicycle_specs?.brake_type ?? "",
    wheel_size_inches:
      data.bicycle_specs?.wheel_size_inches !== null &&
      data.bicycle_specs?.wheel_size_inches !== undefined
        ? String(data.bicycle_specs.wheel_size_inches)
        : "",
    gear_count:
      data.bicycle_specs?.gear_count !== null && data.bicycle_specs?.gear_count !== undefined
        ? String(data.bicycle_specs.gear_count)
        : "",
    default_price_minor: firstPrice,
    default_on_hand: "5",
    version: data.version ?? 1,
    axes,
    colorMeta,
    variants,
    deleted_variant_ids: [],
  };
}

export function hydrateDraftFromLegacy(
  product: AdminProduct,
  legacyVariants: AdminVariant[],
): AtomicProductDraft {
  return hydrateDraftFromEditorData({
    id: product.id,
    name: product.name,
    slug: product.slug,
    product_type: product.product_type,
    is_active: product.is_active,
    short_description: product.short_description ?? null,
    description: product.description ?? null,
    version: product.version ?? 1,
    category_id: product.category.id,
    brand_id: product.brand?.id ?? null,
    category: product.category,
    brand: product.brand,
    bicycle_specs: product.bicycle_specs,
    image_urls: product.image_urls,
    variants: legacyVariants.map((v) => ({
      id: v.id,
      sku: v.sku,
      options: extractVariantOptions(v),
      color_hex: v.color_hex ?? null,
      image_urls: v.image_urls ?? [],
      unit_price_minor: v.unit_price_minor,
      on_hand: v.on_hand,
      is_active: v.is_active,
      size: v.size,
      color: v.color,
      reserved: v.reserved,
      available_quantity: v.available_quantity,
      has_orders: v.has_orders,
    })),
  });
}

export type CategoryTypeRef = {
  id: number;
  name: string;
  slug?: string;
};

const ACCESSORY_CATEGORY_PATTERNS = [
  /\bphu\s*kien\b/,
  /\blinh\s*kien\b/,
  /\baccessor(?:y|ies)\b/,
  /\bparts?\b/,
  /\bmu\s*bao\s*hiem\b/,
  /\bhelmet\b/,
  /\bkhoa\s*xe\b/,
  /\bden\s*xe\b/,
  /\bbinh\s*nuoc\b/,
  /\bbom\s*xe\b/,
  /\byen\s*xe\b/,
];

const BICYCLE_CATEGORY_PATTERNS = [
  /\bxe\s*dap\b/,
  /\bxe\s*dia\s*hinh\b/,
  /\bbicycles?\b/,
  /\bbikes?\b/,
  /\bgravel\b/,
  /\bmtb\b/,
  /\broad\s*bike\b/,
  /\btouring\b/,
  /\bcity\s*bike\b/,
];

function normalizeCategoryText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function inferCategoryProductType(
  category: Pick<CategoryTypeRef, "name" | "slug">,
): "bicycle" | "accessory" | null {
  const haystack = normalizeCategoryText(`${category.slug ?? ""} ${category.name}`);
  if (!haystack) return null;
  if (ACCESSORY_CATEGORY_PATTERNS.some((pattern) => pattern.test(haystack))) {
    return "accessory";
  }
  if (BICYCLE_CATEGORY_PATTERNS.some((pattern) => pattern.test(haystack))) {
    return "bicycle";
  }
  return null;
}

export function isCategoryCompatibleWithProductType(
  category: Pick<CategoryTypeRef, "name" | "slug">,
  productType: "bicycle" | "accessory",
): boolean {
  const inferred = inferCategoryProductType(category);
  return inferred === null || inferred === productType;
}

export function filterCategoriesForProductType<T extends CategoryTypeRef>(
  categories: readonly T[],
  productType: "bicycle" | "accessory",
  currentCategoryId?: string,
): Array<T & { mismatched: boolean }> {
  const currentId = currentCategoryId?.trim() ?? "";
  const result: Array<T & { mismatched: boolean }> = [];
  for (const category of categories) {
    const compatible = isCategoryCompatibleWithProductType(category, productType);
    if (compatible) {
      result.push({ ...category, mismatched: false });
    } else if (currentId && String(category.id) === currentId) {
      result.push({ ...category, mismatched: true });
    }
  }
  return result;
}

export function validateAtomicProductDraft(
  draft: AtomicProductDraft,
  categories?: ReadonlyArray<CategoryTypeRef>,
): AtomicProductValidation {
  const fields: AtomicProductValidation["fields"] = {};
  const variantErrors: AtomicProductValidation["variantErrors"] = {};
  const summaryErrors: string[] = [];

  if (!draft.name.trim() || Array.from(draft.name.trim()).length > 255) {
    fields.name = "Nhập tên sản phẩm từ 1 đến 255 ký tự.";
    summaryErrors.push(fields.name);
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(draft.slug.trim()) || draft.slug.trim().length > 255) {
    fields.slug = "Đường dẫn (slug) chỉ gồm chữ thường, số và dấu gạch ngang.";
    summaryErrors.push(fields.slug);
  }
  if (!Number.isSafeInteger(Number(draft.category_id)) || Number(draft.category_id) <= 0) {
    fields.category_id = "Chọn danh mục sản phẩm.";
    summaryErrors.push(fields.category_id);
  } else if (categories) {
    const selected = categories.find((c) => String(c.id) === draft.category_id.trim());
    if (selected && !isCategoryCompatibleWithProductType(selected, draft.product_type)) {
      const expectedLabel = draft.product_type === "bicycle" ? "Xe đạp" : "Phụ kiện";
      fields.category_id = `Danh mục “${selected.name}” không khớp với loại sản phẩm ${expectedLabel}. Hãy chọn danh mục phù hợp.`;
      summaryErrors.push(fields.category_id);
    }
  }
  if (draft.product_type === "bicycle") {
    if (
      draft.gear_count.trim() &&
      (!/^\d+$/.test(draft.gear_count.trim()) ||
        Number(draft.gear_count.trim()) < 1 ||
        Number(draft.gear_count.trim()) > 2_147_483_647)
    ) {
      fields.gear_count = "Số tốc độ phải là số nguyên dương.";
      summaryErrors.push(fields.gear_count);
    }
    if (
      draft.wheel_size_inches.trim() &&
      (!/^\d{1,3}(\.\d{1,2})?$/.test(draft.wheel_size_inches.trim()) ||
        Number(draft.wheel_size_inches.trim()) <= 0)
    ) {
      fields.wheel_size_inches = "Cỡ bánh phải từ 0,01 đến 999,99 inch.";
      summaryErrors.push(fields.wheel_size_inches);
    }
  }

  if (draft.variants.length === 0) {
    fields.variants = "Cần ít nhất 1 biến thể (SKU) trước khi lưu sản phẩm.";
    summaryErrors.push(fields.variants);
  } else if (draft.variants.length > MAX_VARIANT_COMBINATIONS) {
    fields.variants = `Số lượng biến thể vượt quá tối đa ${MAX_VARIANT_COMBINATIONS}.`;
    summaryErrors.push(fields.variants);
  }

  const seenSkus = new Map<string, string>();
  const seenOptions = new Set<string>();
  let badVariantCount = 0;

  for (const row of draft.variants) {
    const rowErr: AtomicProductValidation["variantErrors"][string] = {};
    const optionEntries = Object.entries(row.options);
    const names = optionEntries.map(([name]) => normalizeAxisName(name).toLowerCase());
    if (new Set(names).size !== names.length || optionEntries.some(([name, value]) =>
      !name.trim() || !value.trim() || name.trim().length > 64 || value.trim().length > 160)) {
      rowErr.options = "Tên hoặc giá trị phân loại trống, quá dài hoặc trùng tên.";
    }
    const combination = canonicalOptionsKey(row.options);
    if (seenOptions.has(combination)) rowErr.options = "Tổ hợp phân loại bị trùng.";
    seenOptions.add(combination);
    if (row.image_urls.length > MAX_VARIANT_IMAGES) {
      rowErr.image_urls = `Mỗi SKU tối đa ${MAX_VARIANT_IMAGES} ảnh.`;
    }
    const sku = row.sku.trim();
    if (!sku) {
      rowErr.sku = "Thiếu mã SKU.";
    } else if (sku.length > 64) {
      rowErr.sku = "SKU tối đa 64 ký tự.";
    } else {
      const normalized = sku.toUpperCase();
      if (seenSkus.has(normalized)) {
        rowErr.sku = "Mã SKU bị trùng.";
      } else {
        seenSkus.set(normalized, row.localKey);
      }
    }

    const priceStr = row.unit_price_minor.trim();
    if (!priceStr) {
      rowErr.unit_price_minor = "Nhập giá bán (VND).";
    } else if (!/^\d+$/.test(priceStr) || !Number.isSafeInteger(Number(priceStr))) {
      rowErr.unit_price_minor = "Giá VND không hợp lệ.";
    } else if (draft.is_active && row.is_active && Number(priceStr) <= 0) {
      rowErr.unit_price_minor = "Giá mở bán phải lớn hơn 0 ₫.";
    }

    const stockStr = row.on_hand.trim();
    if (
      !/^\d+$/.test(stockStr) ||
      !Number.isSafeInteger(Number(stockStr)) ||
      Number(stockStr) > 2_147_483_647
    ) {
      rowErr.on_hand = "Tồn kho nguyên ≥ 0.";
    }

    if (Object.keys(rowErr).length > 0) {
      variantErrors[row.localKey] = rowErr;
      badVariantCount += 1;
    }
  }

  if (badVariantCount > 0) {
    summaryErrors.push(`Có ${badVariantCount} biến thể chưa hợp lệ (kiểm tra SKU, phân loại, ảnh, giá hoặc tồn kho).`);
  }

  return { fields, variantErrors, summaryErrors };
}

export function productEditorSaveError(
  error: { status: number; message: string; errors?: Array<{ field: string | null; message: string }> | null },
  variants: readonly EditorVariantRow[],
): AtomicProductValidation & { message: string; versionConflict: boolean } {
  const fields: AtomicProductValidation["fields"] = {};
  const variantErrors: AtomicProductValidation["variantErrors"] = {};
  const summaryErrors: string[] = [];
  const draftFields = createEmptyProductDraft();
  for (const item of error.errors ?? []) {
    const path = (item.field ?? "").replace(/^body\./, "");
    const match = /^variants\.(\d+)\.(\w+)/.exec(path);
    const row = match ? variants[Number(match[1])] : undefined;
    if (row && match && match[2] in row) {
      variantErrors[row.localKey] = { ...variantErrors[row.localKey], [match[2]]: item.message };
      summaryErrors.push(`SKU ${row.sku}: ${item.message}`);
    } else {
      const field = path.replace(/^bicycle_specs\./, "").split(".")[0];
      if (field in draftFields) fields[field as keyof AtomicProductDraft] = item.message;
      summaryErrors.push(`${path ? `${path}: ` : ""}${item.message}`);
    }
  }
  return {
    fields,
    variantErrors,
    summaryErrors,
    message: summaryErrors[0] || error.message,
    // Other 409 responses describe duplicate data, stock or referenced variants.
    versionConflict: error.status === 409 && error.message === "Sản phẩm đã thay đổi, hãy tải lại",
  };
}

export function buildAtomicProductPayload(
  draft: AtomicProductDraft,
  isEditing: boolean,
): AdminProductAtomicPayload {
  const hasSpecs =
    draft.product_type === "bicycle" &&
    Boolean(
      draft.frame_material.trim() ||
        draft.brake_type.trim() ||
        draft.wheel_size_inches.trim() ||
        draft.gear_count.trim(),
    );

  const payload: AdminProductAtomicPayload = {
    ...(isEditing ? {} : { product_type: draft.product_type }),
    name: draft.name.trim(),
    slug: draft.slug.trim(),
    category_id: Number(draft.category_id),
    brand_id: draft.brand_id.trim() ? Number(draft.brand_id) : null,
    is_active: draft.is_active,
    short_description: draft.short_description.trim(),
    description: draft.description.trim(),
    image_urls: draft.image_urls.map((u) => u.trim()).filter(Boolean),
    ...(draft.product_type === "bicycle"
      ? {
          bicycle_specs: hasSpecs
            ? {
                wheel_size_inches: draft.wheel_size_inches.trim() || null,
                gear_count: draft.gear_count.trim() ? Number(draft.gear_count.trim()) : null,
                brake_type: draft.brake_type.trim() || null,
                frame_material: draft.frame_material.trim() || null,
              }
            : null,
        }
      : {}),
    ...(isEditing && draft.version !== undefined ? { version: draft.version } : {}),
    variants: draft.variants.map((row) => {
      const cleanOptions: Record<string, string> = {};
      for (const [k, v] of Object.entries(row.options)) {
        if (k.trim() && v.trim()) cleanOptions[normalizeAxisName(k)] = v.trim().normalize("NFC");
      }
      const colorValue = getColorFromOptions(cleanOptions);
      const hex = colorValue
        ? normalizeHexColor(row.color_hex) ??
          normalizeHexColor(draft.colorMeta[colorValue]?.hex) ??
          resolveColorHex(colorValue)
        : null;

      return {
        ...(row.id !== undefined ? { id: row.id } : {}),
        sku: row.sku.trim(),
        options: cleanOptions,
        ...(hex ? { color_hex: hex } : {}),
        image_urls: row.image_urls.map((u) => u.trim()).filter(Boolean),
        unit_price_minor: Number(row.unit_price_minor.trim()),
        on_hand: Number(row.on_hand.trim()),
        is_active: row.is_active,
      };
    }),
    deleted_variant_ids: [...new Set(draft.deleted_variant_ids)],
  };

  return payload;
}

/**
 * Merges category-defined default attributes (`Record<string, string[]>`) into
 * the product editor's axes and colorMeta without losing already entered values.
 */
export function mergeCategoryAttributesIntoDraft(
  draft: AtomicProductDraft,
  categoryAttributes: Record<string, string[]> | null | undefined,
): AtomicProductDraft {
  if (!categoryAttributes || Object.keys(categoryAttributes).length === 0) return draft;
  const nextAxes: OptionAxisDraft[] = draft.axes.map((a) => ({ ...a, values: [...a.values] }));
  const nextColorMeta: Record<string, ColorMediaMeta> = { ...draft.colorMeta };

  for (const [rawKey, rawValues] of Object.entries(categoryAttributes)) {
    const name = normalizeAxisName(rawKey);
    if (!name || !Array.isArray(rawValues)) continue;
    const cleanValues = [...new Set(rawValues.map((v) => String(v).trim()).filter(Boolean))];
    const existingIdx = nextAxes.findIndex(
      (a) => normalizeAxisName(a.name).toLowerCase() === name.toLowerCase(),
    );

    if (existingIdx >= 0) {
      const existing = nextAxes[existingIdx];
      const lower = new Set(existing.values.map((v) => v.toLowerCase()));
      for (const val of cleanValues) {
        if (!lower.has(val.toLowerCase())) {
          existing.values.push(val);
          lower.add(val.toLowerCase());
        }
      }
    } else if (nextAxes.length < MAX_AXES) {
      nextAxes.push({
        id: `axis-cat-${slugifyToken(name) || nextAxes.length}`,
        name,
        values: cleanValues,
      });
    }

    if (isColorAxisName(name)) {
      for (const val of cleanValues) {
        if (!nextColorMeta[val]) {
          nextColorMeta[val] = { hex: resolveColorHex(val), image_urls: [] };
        }
      }
    }
  }

  return { ...draft, axes: nextAxes, colorMeta: nextColorMeta };
}
