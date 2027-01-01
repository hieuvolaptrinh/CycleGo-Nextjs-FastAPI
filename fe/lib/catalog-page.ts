import type { StoreProductCardModel } from "@/components/storefront/product-card";

export type ProductPage = {
  items: StoreProductCardModel[];
  page: number;
  page_size: number;
  total: number;
  price_filter_basis?: "final";
};
type Result = { data?: ProductPage; invalid: boolean };
type Variant = {
  id: number;
  unit_price_minor: number;
  final_price_minor: number;
  available_quantity: number;
  image_urls: string[];
};

export function listingPrice(item: StoreProductCardModel) {
  return item.matched_final_price_minor ?? item.min_final_price_minor ?? item.min_price_minor;
}

// Older deployments apply price bounds before promotions and may ignore sort/brand.
export async function catalogPage(
  query: URLSearchParams,
  load: (params: URLSearchParams) => Promise<Result>,
  readVariants: (item: StoreProductCardModel) => Promise<Variant[] | undefined>,
): Promise<Result> {
  const result = await load(query);
  const { data } = result;
  const sort = query.get("sort");
  const brand = query.get("brand");
  if (!data || data.price_filter_basis === "final") return result;
  const range = query.has("min_price") || query.has("max_price");
  if (!range && ((!sort && !brand) || !data.items.length || data.items[0].matched_final_price_minor != null)) {
    return result;
  }

  // A discounted SKU may have been excluded even if the original response was empty.
  const min = Number(query.get("min_price") ?? 0);
  const max = Number(query.get("max_price") ?? Infinity);
  const fits = (price: number) => price >= min && price <= max;
  let items = [...data.items];
  if (range || data.total > data.page_size) {
    const params = new URLSearchParams(query);
    params.delete("min_price");
    params.delete("max_price");
    params.set("page_size", "100");
    items = [];
    let total: number | undefined;
    for (let page = 1; total === undefined || items.length < total; page++) {
      params.set("page", String(page));
      const batch = await load(params);
      if (!batch.data) return batch;
      total ??= batch.data.total;
      if (!Number.isSafeInteger(total) || total < 0 || batch.data.page !== page ||
          (total > 0 && !batch.data.items.length) || batch.data.total !== total) {
        return { invalid: false };
      }
      items.push(...batch.data.items);
    }
    if (items.length !== total || new Set(items.map(item => item.id)).size !== total) return { invalid: false };
  }
  if (brand) items = items.filter(item => item.brand?.slug === brand);
  const matches: StoreProductCardModel[] = [];
  for (const item of items) {
    if (item.min_price_minor === item.max_price_minor && (!range || item.min_final_price_minor === item.min_price_minor)) {
      const price = listingPrice(item);
      if (fits(price)) matches.push({ ...item, matched_final_price_minor: price });
      continue;
    }
    // A SKU-specific discount can change the matching color, size and stock.
    const variants = await readVariants(item);
    if (!variants) return { invalid: false };
    const eligible = variants.filter(v => fits(v.final_price_minor) &&
      (query.get("in_stock") !== "true" || v.available_quantity > 0));
    eligible.sort((a, b) => Number(b.available_quantity > 0) - Number(a.available_quantity > 0)
      || a.unit_price_minor - b.unit_price_minor || a.id - b.id);
    const match = eligible[0];
    if (!match) continue;
    matches.push({
      ...item,
      matched_variant_id: match.id,
      matched_final_price_minor: match.final_price_minor,
      matching_in_stock: match.available_quantity > 0,
      image_url: match.image_urls[0] ?? item.image_url,
      min_price_minor: Math.min(...eligible.map(v => v.unit_price_minor)),
      max_price_minor: Math.max(...eligible.map(v => v.unit_price_minor)),
    });
  }
  if (sort) {
    const direction = sort === "price_desc" ? -1 : 1;
    matches.sort((a, b) => direction * (listingPrice(a) - listingPrice(b)) || b.id - a.id);
  }
  const start = (data.page - 1) * data.page_size;
  return { data: { ...data, total: matches.length, items: matches.slice(start, start + data.page_size) }, invalid: false };
}
