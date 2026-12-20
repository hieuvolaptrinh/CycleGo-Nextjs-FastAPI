import { getProductTotalStock, type StorefrontProduct } from "./types";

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
