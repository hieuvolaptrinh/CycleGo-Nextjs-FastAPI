export const RECENTLY_VIEWED_KEY = "cyclego:recently-viewed";
export const RECENTLY_VIEWED_LIMIT = 8;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Reads the stored list. Anything that is not a list of product slugs is dropped. */
export function parseViewed(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const slugs = value.filter((item): item is string => typeof item === "string" && item.length <= 160 && SLUG.test(item));
    return [...new Set(slugs)].slice(0, RECENTLY_VIEWED_LIMIT);
  } catch {
    return [];
  }
}

/** Puts the product at the front, newest first, without repeating it. */
export function addViewed(viewed: readonly string[], slug: string): string[] {
  if (!SLUG.test(slug)) return [...viewed];
  return [slug, ...viewed.filter((item) => item !== slug)].slice(0, RECENTLY_VIEWED_LIMIT);
}

/** Records a visit and returns the products seen before this one. */
export function recordView(storage: Pick<Storage, "getItem" | "setItem">, slug: string): string[] {
  try {
    const viewed = parseViewed(storage.getItem(RECENTLY_VIEWED_KEY));
    storage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(addViewed(viewed, slug)));
    return viewed.filter((item) => item !== slug);
  } catch {
    // Storage can be blocked or full. The product page works without this list.
    return [];
  }
}
