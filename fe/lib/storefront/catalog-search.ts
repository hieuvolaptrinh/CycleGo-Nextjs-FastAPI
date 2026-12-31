// A new search starts on the first page and uses only the submitted fields.
export function catalogSearchHref(fields: FormData) {
  const params = new URLSearchParams();
  for (const [key, value] of fields) {
    if (typeof value === "string" && value.trim()) params.set(key, value.trim());
  }
  return params.size ? `/products?${params}` : "/products";
}

/** API path for search suggestions. `filters` uses the /products page parameters. */
export function suggestionPath(text: string, filters = "") {
  const page = new URLSearchParams(filters);
  const query = new URLSearchParams({ q: text, page_size: "5" });
  const type = page.get("type");
  if (type) query.set("product_type", type === "bike" ? "bicycle" : "accessory");
  for (const [from, to] of [["category", "category"], ["minPrice", "min_price"], ["maxPrice", "max_price"]]) {
    const value = page.get(from);
    if (value) query.set(to, value);
  }
  for (const key of ["brand", "sort"]) {
    const value = page.get(key);
    if (value) query.set(key, value);
  }
  if (page.get("inStock")) query.set("in_stock", "true");
  return `/products?${query}`;
}
