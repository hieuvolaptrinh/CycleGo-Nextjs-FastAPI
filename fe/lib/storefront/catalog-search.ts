// A new search starts on the first page and uses only the submitted fields.
export function catalogSearchHref(fields: FormData) {
  const params = new URLSearchParams();
  for (const [key, value] of fields) {
    if (typeof value === "string" && value.trim()) params.set(key, value.trim());
  }
  return params.size ? `/products?${params}` : "/products";
}
