import { homeCategories, type Category } from "@/lib/home-categories";
import { catalogPage, type ProductPage } from "@/lib/catalog-page";

export type { ProductPage };
export type ListingVariant = {
  id: number;
  color: string | null;
  color_hex?: string | null;
  available_quantity: number;
  unit_price_minor: number;
  final_price_minor: number;
  image_urls: string[];
};
export type ListingDetail = { variants: ListingVariant[] };
export type CategoryFacet = { name: string; slug: string; count: number; image: string | null; line?: string };

const origin = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8888").replace(/\/$/, "");
// Riding photos for the bike lines we have one for. Other lines use a product photo.
const linePhotos: Record<string, string> = {
  trail: "/images/cyclego/da-lat.webp",
  gravel: "/images/cyclego/hero.webp",
};

// Decorative data: the listing still works when one of these reads fails.
async function readOptional<T>(path: string, fresh = false): Promise<T | undefined> {
  try {
    const response = await fetch(`${origin}/api/v1${path}`, {
      ...(fresh ? { cache: "no-store" as const } : { next: { revalidate: 60 } }),
      signal: AbortSignal.timeout(5000),
    });
    return response.ok ? (await response.json()).data : undefined;
  } catch {
    return undefined;
  }
}

export async function readBrands() {
  return (await readOptional<{ name: string; slug: string }[]>("/brands")) ?? [];
}

export function readProducts(query: URLSearchParams) {
  return catalogPage(query, fetchProducts, async (item) => {
    const detail = await readOptional<ListingDetail>(`/products/${encodeURIComponent(item.slug)}`, true);
    return detail?.variants;
  });
}

async function fetchProducts(query: URLSearchParams) {
  try {
    const response = await fetch(`${origin}/api/v1/products?${query}`, { cache: "no-store" });
    if (response.ok) return { data: (await response.json()).data as ProductPage, invalid: false };
    return { data: undefined, invalid: response.status === 422 };
  } catch {
    // The API may be offline. Keep the filters available for a retry.
    return { data: undefined, invalid: false };
  }
}

/** Categories that hold at least one product of the given type. */
export async function readCategoryFacets(productType: string): Promise<CategoryFacet[]> {
  const categories = (await readOptional<Category[]>("/categories")) ?? [];
  const lines = new Map(homeCategories(categories).map(({ slug, image }) => [slug, image]));
  const facets = await Promise.all(categories.map(async ({ name, slug }) => {
    const query = new URLSearchParams({ category: slug, page_size: "1" });
    if (productType) query.set("product_type", productType);
    const page = await readOptional<ProductPage>(`/products?${query}`);
    const line = lines.get(slug);
    const image = (line && linePhotos[line]) || (page?.items[0]?.image_url ?? null);
    return { name, slug, count: page?.total ?? 0, image, line };
  }));
  return facets.filter(({ count }) => count > 0).sort((a, b) => b.count - a.count);
}

export async function readListingDetail(slug: string): Promise<ListingDetail | undefined> {
  const detail = await readOptional<ListingDetail>(`/products/${encodeURIComponent(slug)}`);
  // Keep only what the cards use, since this is sent to the browser.
  return detail && { variants: detail.variants };
}
