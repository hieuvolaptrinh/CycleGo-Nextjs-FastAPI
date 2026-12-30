export interface StorefrontVariant {
  id: string;
  size?: string;
  color?: string;
  price: number;
  stock: number;
  image?: string;
}

export interface StorefrontProduct {
  slug: string;
  name: string;
  category: string;
  type: "bike" | "part";
  description: string;
  image: string;
  images: string[];
  price: number;
  brand: string;
  specs: Record<string, string>;
  variants: StorefrontVariant[];
  featured: boolean;
  promotionEligible: boolean;
}

export function getProductTotalStock(product: StorefrontProduct): number {
  if (!product.variants || product.variants.length === 0) return 0;
  return product.variants.reduce((sum, v) => sum + Math.max(0, v.stock), 0);
}

export function getProductPriceRange(product: StorefrontProduct): {
  min: number;
  max: number;
} {
  if (!product.variants || product.variants.length === 0) {
    return { min: product.price, max: product.price };
  }
  const prices = product.variants.map((v) => v.price);
  return {
    min: Math.min(...prices),
    max: Math.max(...prices),
  };
}

export function getDefaultVariant(
  product: StorefrontProduct
): StorefrontVariant | undefined {
  if (!product.variants || product.variants.length === 0) return undefined;
  return (
    product.variants.find((v) => v.stock > 0) ?? product.variants[0]
  );
}

export function getPrimaryImage(product: StorefrontProduct): string {
  return product.image || product.images[0] || "";
}

export function getProductGalleryImages(product: StorefrontProduct): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];

  const pushUnique = (src?: string) => {
    if (!src) return;
    const trimmed = src.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    ordered.push(trimmed);
  };

  pushUnique(product.image);
  for (const img of product.images ?? []) {
    pushUnique(img);
  }
  for (const variant of product.variants ?? []) {
    pushUnique(variant.image);
  }

  return ordered;
}

export function formatVariantLabel(variant: StorefrontVariant): string {
  const parts = [variant.color, variant.size].filter(
    (part): part is string => Boolean(part && part.trim())
  );
  return parts.length > 0 ? parts.join(" · ") : "Tiêu chuẩn";
}

export function getDistinctColors(product: StorefrontProduct): string[] {
  const seen = new Set<string>();
  const colors: string[] = [];
  for (const variant of product.variants ?? []) {
    if (variant.color && !seen.has(variant.color)) {
      seen.add(variant.color);
      colors.push(variant.color);
    }
  }
  return colors;
}

export function getDistinctSizes(product: StorefrontProduct): string[] {
  const seen = new Set<string>();
  const sizes: string[] = [];
  for (const variant of product.variants ?? []) {
    if (variant.size && !seen.has(variant.size)) {
      seen.add(variant.size);
      sizes.push(variant.size);
    }
  }
  return sizes;
}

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
  // Plain Vietnamese names come last, after the more specific shades above.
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

export function getColorSwatchHex(colorName: string): string {
  for (const [pattern, hex] of COLOR_SWATCH_MAP) {
    if (pattern.test(colorName)) {
      return hex;
    }
  }
  return "#64748B";
}
