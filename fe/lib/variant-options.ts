export const COLOR_AXIS_NAME = "Màu sắc";
export const SIZE_AXIS_NAME = "Size";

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

export function isColorAxisName(axisName: string): boolean {
  return COLOR_AXIS_ALIASES.has(axisName.trim().normalize("NFC").toLowerCase());
}

export function isSizeAxisName(axisName: string): boolean {
  return SIZE_AXIS_ALIASES.has(axisName.trim().normalize("NFC").toLowerCase());
}

export function normalizeHexColor(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [r, g, b] = trimmed.slice(1).split("");
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return null;
}

export function resolveColorHex(
  colorName: string | null | undefined,
  explicitHex?: string | null,
): string {
  const validHex = normalizeHexColor(explicitHex);
  if (validHex) return validHex;
  if (colorName) {
    for (const [pattern, hex] of COLOR_SWATCH_MAP) {
      if (pattern.test(colorName)) return hex;
    }
  }
  return "#64748B";
}

export type VariantOptionSource = {
  options?: Record<string, string> | null;
  options_at_purchase?: Record<string, string> | null;
  color?: string | null;
  size?: string | null;
  color_at_purchase?: string | null;
  size_at_purchase?: string | null;
  color_hex?: string | null;
  color_hex_at_purchase?: string | null;
};

/**
 * Returns a clean Record<string, string> of option axis -> value from either
 * the new dynamic `options` / `options_at_purchase` field or legacy `color`/`size`.
 */
export function extractVariantOptions(source: VariantOptionSource): Record<string, string> {
  const result: Record<string, string> = {};
  const rawMap = source.options ?? source.options_at_purchase;
  if (rawMap && typeof rawMap === "object") {
    for (const [rawKey, rawVal] of Object.entries(rawMap)) {
      const key = rawKey.trim();
      const value = typeof rawVal === "string" ? rawVal.trim() : String(rawVal ?? "").trim();
      if (key && value) {
        result[key] = value;
      }
    }
  }

  const hasColorKey = Object.keys(result).some(isColorAxisName);
  const legacyColor = (source.color ?? source.color_at_purchase)?.trim();
  if (!hasColorKey && legacyColor) {
    result[COLOR_AXIS_NAME] = legacyColor;
  }

  const hasSizeKey = Object.keys(result).some(isSizeAxisName);
  const legacySize = (source.size ?? source.size_at_purchase)?.trim();
  if (!hasSizeKey && legacySize) {
    result[SIZE_AXIS_NAME] = legacySize;
  }

  return result;
}

export function getOptionEntries(source: VariantOptionSource): Array<[string, string]> {
  const options = extractVariantOptions(source);
  const entries = Object.entries(options);
  return entries.sort(([a], [b]) => {
    const rank = (key: string) => (isColorAxisName(key) ? 0 : isSizeAxisName(key) ? 1 : 2);
    const diff = rank(a) - rank(b);
    return diff !== 0 ? diff : a.localeCompare(b, "vi");
  });
}

export function formatVariantOptionsLabel(
  source: VariantOptionSource,
  fallback = "Mặc định",
): string {
  const entries = getOptionEntries(source);
  if (entries.length === 0) return fallback;
  return entries
    .map(([axis, value]) =>
      isColorAxisName(axis)
        ? value
        : isSizeAxisName(axis)
          ? `Cỡ ${value}`
          : `${axis}: ${value}`,
    )
    .join(" · ");
}

const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"];

export function sortOptionValues(axisName: string, values: string[]): string[] {
  const unique = [...new Set(values.map((v) => v.trim()).filter(Boolean))];
  if (!isSizeAxisName(axisName)) return unique;
  return unique.sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(a.toUpperCase());
    const ib = SIZE_ORDER.indexOf(b.toUpperCase());
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1;
    if (ib >= 0) return 1;
    return a.localeCompare(b, "vi", { numeric: true });
  });
}

export type DynamicVariantAxis = {
  name: string;
  isColor: boolean;
  isSize: boolean;
  values: Array<{
    value: string;
    colorHex?: string;
    hasStock: boolean;
  }>;
};

export type SelectableVariant = VariantOptionSource & {
  id: number;
  available_quantity: number;
};

/**
 * Extracts all dynamic option axes across a product's variants in display order:
 * Màu sắc first, Size second, then arbitrary axes in order of discovery.
 */
export function buildVariantAxes(variants: readonly SelectableVariant[]): DynamicVariantAxis[] {
  const axisOrder: string[] = [];
  const axisValues = new Map<string, string[]>();
  const colorHexByValue = new Map<string, string>();
  const stockByAxisValue = new Set<string>();

  for (const variant of variants) {
    const options = extractVariantOptions(variant);
    for (const [axis, value] of Object.entries(options)) {
      if (!axisValues.has(axis)) {
        axisOrder.push(axis);
        axisValues.set(axis, []);
      }
      axisValues.get(axis)!.push(value);
      if (isColorAxisName(axis) && !colorHexByValue.has(value)) {
        colorHexByValue.set(
          value,
          resolveColorHex(value, variant.color_hex ?? variant.color_hex_at_purchase),
        );
      }
      if (variant.available_quantity > 0) {
        stockByAxisValue.add(`${axis}\u0000${value}`);
      }
    }
  }

  axisOrder.sort((a, b) => {
    const rank = (key: string) => (isColorAxisName(key) ? 0 : isSizeAxisName(key) ? 1 : 2);
    return rank(a) - rank(b);
  });

  return axisOrder.map((name) => {
    const isColor = isColorAxisName(name);
    const isSize = isSizeAxisName(name);
    const sortedValues = sortOptionValues(name, axisValues.get(name) ?? []);
    return {
      name,
      isColor,
      isSize,
      values: sortedValues.map((value) => ({
        value,
        colorHex: isColor ? (colorHexByValue.get(value) ?? resolveColorHex(value)) : undefined,
        hasStock: stockByAxisValue.has(`${name}\u0000${value}`),
      })),
    };
  });
}

/**
 * Finds the best variant when the user selects `nextValue` on `changedAxis`:
 * 1. Exact match on all current options with the changed axis updated (prefer in-stock).
 * 2. Highest overlap with other currently selected axes (prefer in-stock).
 * 3. Any in-stock variant with `changedAxis === nextValue`, else first matching variant.
 */
export function selectVariantForAxisValue<T extends SelectableVariant>(
  variants: readonly T[],
  currentVariant: T,
  changedAxis: string,
  nextValue: string,
): T {
  const currentOptions = extractVariantOptions(currentVariant);
  const desired = { ...currentOptions, [changedAxis]: nextValue };
  const candidates = variants.filter(
    (variant) => extractVariantOptions(variant)[changedAxis] === nextValue,
  );
  if (candidates.length === 0) return currentVariant;

  const score = (variant: T) => {
    const opts = extractVariantOptions(variant);
    let matches = 0;
    for (const [k, v] of Object.entries(desired)) {
      if (opts[k] === v) matches += 1;
    }
    return matches * 10 + (variant.available_quantity > 0 ? 1 : 0);
  };

  return candidates.reduce((best, candidate) =>
    score(candidate) > score(best) ? candidate : best,
  );
}

/**
 * Checks whether a specific value on an axis has any in-stock variant compatible with
 * the other axes of the currently selected variant.
 */
export function isAxisValueInStockForSelection(
  variants: readonly SelectableVariant[],
  currentVariant: SelectableVariant,
  axisName: string,
  value: string,
): boolean {
  const currentOptions = extractVariantOptions(currentVariant);
  const exactCompatible = variants.filter((variant) => {
    const opts = extractVariantOptions(variant);
    if (opts[axisName] !== value) return false;
    return Object.entries(currentOptions).every(
      ([k, v]) => k === axisName || opts[k] === v,
    );
  });
  if (exactCompatible.length > 0) {
    return exactCompatible.some((v) => v.available_quantity > 0);
  }
  return variants.some(
    (variant) =>
      extractVariantOptions(variant)[axisName] === value && variant.available_quantity > 0,
  );
}
