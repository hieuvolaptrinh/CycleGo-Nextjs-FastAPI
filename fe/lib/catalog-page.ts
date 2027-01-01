import type { StoreProductCardModel } from "@/components/storefront/product-card";

export type ProductPage = { items: StoreProductCardModel[]; page: number; page_size: number; total: number };
type Result = { data?: ProductPage; invalid: boolean };

export function listingPrice(item: StoreProductCardModel) {
  return item.matched_final_price_minor ?? item.min_final_price_minor ?? item.min_price_minor;
}

// The older API ignores sort and brand and omits matched_final_price_minor.
// Remove this compatibility path once all environments return the new contract.
export async function catalogPage(
  query: URLSearchParams,
  load: (params: URLSearchParams) => Promise<Result>,
  readMatchedPrice: (item: StoreProductCardModel) => Promise<number | undefined>,
): Promise<Result> {
  const result = await load(query);
  const { data } = result;
  const sort = query.get("sort");
  const brand = query.get("brand");
  if (!data || (!sort && !brand) || !data.items.length || data.items[0].matched_final_price_minor != null) {
    return result;
  }

  // Sort the entire matching set before slicing, never just the visible page.
  let items = [...data.items];
  if (data.total > data.page_size) {
    const params = new URLSearchParams(query);
    params.set("page_size", "100");
    items = [];
    for (let page = 1; items.length < data.total; page++) {
      params.set("page", String(page));
      const batch = await load(params);
      if (!batch.data) return batch;
      if (batch.data.page !== page || !batch.data.items.length || batch.data.total !== data.total) {
        return { invalid: false };
      }
      items.push(...batch.data.items);
    }
    if (new Set(items.map(item => item.id)).size !== data.total) return { invalid: false };
  }
  if (brand) items = items.filter(item => item.brand?.slug === brand);
  if (sort) {
    // The cheapest SKU can be sold out. Sort by the SKU the card links to.
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const price = item.min_price_minor < item.max_price_minor
        ? await readMatchedPrice(item) : listingPrice(item);
      if (price == null) return { invalid: false };
      items[i] = { ...item, matched_final_price_minor: price };
    }
    const direction = sort === "price_desc" ? -1 : 1;
    items.sort((a, b) => direction * (listingPrice(a) - listingPrice(b)) || b.id - a.id);
  }
  const start = (data.page - 1) * data.page_size;
  return { data: { ...data, total: items.length, items: items.slice(start, start + data.page_size) }, invalid: false };
}
