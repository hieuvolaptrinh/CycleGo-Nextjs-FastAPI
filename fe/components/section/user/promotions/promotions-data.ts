export type DealItem = {
  slug: string;
  name: string;
  image: string | null;
  price: number;
  originalPrice: number;
  variantId: number;
  inStock: boolean;
  type: "bike" | "part";
};

export type Promotion = {
  id: number;
  name: string;
  endsAt: string;
  items: DealItem[];
};

type SaleVariant = {
  product_slug: string;
  product_name: string;
  product_type: "bicycle" | "accessory";
  image_url: string | null;
  in_stock: boolean;
  variant_id: number;
  original_price_minor: number;
  final_price_minor: number;
};

type PublicSale = { id: number; name: string; ends_at: string; variants: SaleVariant[] };

function compareVariants(a: DealItem, b: DealItem) {
  return Number(b.inStock) - Number(a.inStock)
    || a.originalPrice - b.originalPrice
    || a.variantId - b.variantId;
}

function toPromotion(sale: PublicSale): Promotion {
  if (!Number.isSafeInteger(sale.id) || !sale.name?.trim() || !Number.isFinite(Date.parse(sale.ends_at))) {
    throw new Error("Invalid promotion");
  }

  // Match catalog selection and keep the photo, price and link on the same SKU.
  const products = new Map<string, DealItem>();
  for (const variant of sale.variants) {
    const {
      product_slug: slug,
      product_name: name,
      product_type: kind,
      in_stock: inStock,
      variant_id: variantId,
      original_price_minor: originalPrice,
      final_price_minor: price,
    } = variant;
    if (
      !slug?.trim() || !name?.trim() || (kind !== "bicycle" && kind !== "accessory") ||
      typeof inStock !== "boolean" || !Number.isSafeInteger(variantId) || variantId <= 0 ||
      !Number.isSafeInteger(price) || !Number.isSafeInteger(originalPrice) ||
      price < 0 || price >= originalPrice
    ) {
      throw new Error("Invalid sale variant");
    }

    const item: DealItem = {
      slug, name, image: variant.image_url, price, originalPrice, variantId, inStock,
      type: kind === "bicycle" ? "bike" : "part",
    };
    const current = products.get(slug);
    if (!current || compareVariants(item, current) < 0) products.set(slug, item);
  }
  return { id: sale.id, name: sale.name, endsAt: sale.ends_at, items: Array.from(products.values()) };
}

// The public endpoint selects active sales and resolves overlaps at request time.
export async function readPromotions(): Promise<Promotion[] | null> {
  const origin = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8888").replace(/\/$/, "");
  try {
    const response = await fetch(`${origin}/api/v1/promotions`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const { data, success } = await response.json();
    if (success === false || !Array.isArray(data)) return null;
    return data.map(toPromotion).filter((promotion) => promotion.items.length > 0);
  } catch {
    return null;
  }
}
