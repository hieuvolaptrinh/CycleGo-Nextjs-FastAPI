import assert from "node:assert/strict";
import test from "node:test";
import { catalogSearchHref } from "./storefront/catalog-search.ts";

function search(fields) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return catalogSearchHref(form);
}

test("a fresh header search trims the keyword and starts on page one", () => {
  assert.equal(search({ q: "  Mũ Trail  " }), "/products?q=M%C5%A9+Trail");
});

test("spaces alone open the full catalog", () => {
  assert.equal(search({ q: "   " }), "/products");
});

test("punctuation in a keyword cannot inject filters or a fragment", () => {
  const q = "Xe &type=bike + #25";
  const url = new URL(search({ q }), "https://example.org");
  assert.deepEqual([...url.searchParams], [["q", q]]);
  assert.equal(url.hash, "");
});

test("applying catalog filters retains the query and omits empty fields", () => {
  assert.equal(
    search({ q: "Trail", type: "part", minPrice: "0", maxPrice: "" }),
    "/products?q=Trail&type=part&minPrice=0",
  );
});
