import type { StorefrontProduct } from "./types";
import { getProductPriceRange, getProductTotalStock } from "./types";

export type ProductTypeFilter = "all" | "bike" | "part";
export type CatalogSortOption =
  | "featured"
  | "price-asc"
  | "price-desc"
  | "name-asc";

export interface CatalogFilterState {
  q: string;
  type: ProductTypeFilter;
  category: string;
  brand: string;
  minPrice: string;
  maxPrice: string;
  inStockOnly: boolean;
  promoOnly: boolean;
  sort: CatalogSortOption;
}

export const DEFAULT_CATALOG_FILTERS: CatalogFilterState = {
  q: "",
  type: "all",
  category: "",
  brand: "",
  minPrice: "",
  maxPrice: "",
  inStockOnly: false,
  promoOnly: false,
  sort: "featured",
};

export const SORT_OPTION_LABELS: Record<CatalogSortOption, string> = {
  featured: "Featured",
  "price-asc": "Price: Low to High",
  "price-desc": "Price: High to Low",
  "name-asc": "Name: A to Z",
};

const VALID_TYPES = new Set<ProductTypeFilter>(["all", "bike", "part"]);
const VALID_SORTS = new Set<CatalogSortOption>([
  "featured",
  "price-asc",
  "price-desc",
  "name-asc",
]);

export function parseCatalogParams(
  searchParams: Pick<URLSearchParams, "get">
): CatalogFilterState {
  const rawType = (searchParams.get("type") ?? "").toLowerCase();
  const type: ProductTypeFilter = VALID_TYPES.has(rawType as ProductTypeFilter)
    ? (rawType as ProductTypeFilter)
    : "all";

  const rawSort = (searchParams.get("sort") ?? "").toLowerCase();
  const sort: CatalogSortOption = VALID_SORTS.has(rawSort as CatalogSortOption)
    ? (rawSort as CatalogSortOption)
    : "featured";

  const minPriceRaw = searchParams.get("minPrice") ?? "";
  const maxPriceRaw = searchParams.get("maxPrice") ?? "";

  return {
    q: searchParams.get("q") ?? "",
    type,
    category: searchParams.get("category") ?? "",
    brand: searchParams.get("brand") ?? "",
    minPrice: /^\d+(\.\d+)?$/.test(minPriceRaw) ? minPriceRaw : "",
    maxPrice: /^\d+(\.\d+)?$/.test(maxPriceRaw) ? maxPriceRaw : "",
    inStockOnly: searchParams.get("stock") === "1",
    promoOnly: searchParams.get("promo") === "1",
    sort,
  };
}

export function serializeCatalogParams(
  filters: CatalogFilterState
): URLSearchParams {
  const params = new URLSearchParams();

  const trimmedQuery = filters.q.trim();
  if (trimmedQuery) params.set("q", trimmedQuery);
  if (filters.type !== "all") params.set("type", filters.type);
  if (filters.category) params.set("category", filters.category);
  if (filters.brand) params.set("brand", filters.brand);
  if (filters.minPrice.trim()) params.set("minPrice", filters.minPrice.trim());
  if (filters.maxPrice.trim()) params.set("maxPrice", filters.maxPrice.trim());
  if (filters.inStockOnly) params.set("stock", "1");
  if (filters.promoOnly) params.set("promo", "1");
  if (filters.sort !== "featured") params.set("sort", filters.sort);

  return params;
}

export function countActiveFilters(filters: CatalogFilterState): number {
  let count = 0;
  if (filters.q.trim()) count += 1;
  if (filters.type !== "all") count += 1;
  if (filters.category) count += 1;
  if (filters.brand) count += 1;
  if (filters.minPrice.trim() || filters.maxPrice.trim()) count += 1;
  if (filters.inStockOnly) count += 1;
  if (filters.promoOnly) count += 1;
  return count;
}

export function filterAndSortProducts(
  items: readonly StorefrontProduct[],
  filters: CatalogFilterState
): StorefrontProduct[] {
  const query = filters.q.trim().toLowerCase();
  const minPrice = filters.minPrice.trim() ? Number(filters.minPrice) : null;
  const maxPrice = filters.maxPrice.trim() ? Number(filters.maxPrice) : null;

  const filtered = items.filter((product) => {
    if (filters.type !== "all" && product.type !== filters.type) {
      return false;
    }

    if (
      filters.category &&
      product.category.toLowerCase() !== filters.category.toLowerCase()
    ) {
      return false;
    }

    if (
      filters.brand &&
      product.brand.toLowerCase() !== filters.brand.toLowerCase()
    ) {
      return false;
    }

    if (filters.inStockOnly && getProductTotalStock(product) <= 0) {
      return false;
    }

    if (filters.promoOnly && !product.promotionEligible) {
      return false;
    }

    const { min, max } = getProductPriceRange(product);
    if (minPrice !== null && !Number.isNaN(minPrice) && max < minPrice) {
      return false;
    }
    if (maxPrice !== null && !Number.isNaN(maxPrice) && min > maxPrice) {
      return false;
    }

    if (query) {
      const specsText = Object.entries(product.specs ?? {})
        .map(([k, v]) => `${k} ${v}`)
        .join(" ");
      const haystack = [
        product.name,
        product.brand,
        product.category,
        product.type,
        product.description,
        specsText,
      ]
        .join(" ")
        .toLowerCase();

      const terms = query.split(/\s+/).filter(Boolean);
      const matchesAll = terms.every((term) => haystack.includes(term));
      if (!matchesAll) return false;
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    const aPrice = getProductPriceRange(a).min;
    const bPrice = getProductPriceRange(b).min;

    switch (filters.sort) {
      case "price-asc":
        return aPrice - bPrice || a.name.localeCompare(b.name);
      case "price-desc":
        return bPrice - aPrice || a.name.localeCompare(b.name);
      case "name-asc":
        return a.name.localeCompare(b.name);
      case "featured":
      default: {
        const featuredDiff = Number(b.featured) - Number(a.featured);
        if (featuredDiff !== 0) return featuredDiff;
        const stockDiff =
          Number(getProductTotalStock(b) > 0) -
          Number(getProductTotalStock(a) > 0);
        if (stockDiff !== 0) return stockDiff;
        return a.name.localeCompare(b.name);
      }
    }
  });

  return sorted;
}

export function getRelatedProducts(
  current: StorefrontProduct,
  allProducts: readonly StorefrontProduct[],
  limit = 4
): StorefrontProduct[] {
  return allProducts
    .filter((candidate) => candidate.slug !== current.slug)
    .map((candidate) => {
      let score = 0;
      if (candidate.category === current.category) score += 5;
      if (candidate.type === current.type) score += 3;
      if (candidate.brand === current.brand) score += 2;
      if (candidate.featured) score += 1;
      if (getProductTotalStock(candidate) > 0) score += 1;
      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score || a.candidate.name.localeCompare(b.candidate.name))
    .slice(0, limit)
    .map((entry) => entry.candidate);
}
