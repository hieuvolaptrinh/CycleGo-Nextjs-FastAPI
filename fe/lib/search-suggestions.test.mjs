import assert from "node:assert/strict";
import test from "node:test";
import { suggestionPath } from "./storefront/catalog-search.ts";

test("suggestions keep the listing filters", () => {
  assert.equal(suggestionPath("trail"), "/products?q=trail&page_size=5");
  assert.equal(
    suggestionPath("mũ", "type=part&category=helmets&minPrice=1000&maxPrice=5000&inStock=1"),
    "/products?q=m%C5%A9&page_size=5&product_type=accessory&category=helmets&min_price=1000&max_price=5000&in_stock=true",
  );
});
