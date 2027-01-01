import assert from "node:assert/strict";
import test from "node:test";
import { catalogPage } from "./catalog-page.ts";

const items = Array.from({ length: 105 }, (_, i) => ({
  id: i + 1,
  brand: { slug: i % 2 ? "a" : "b" },
  min_price_minor: i + 10,
  max_price_minor: i + 10,
  min_final_price_minor: i === 104 ? 1 : i + 10,
}));

async function legacy(query) {
  const page = Number(query.get("page"));
  const size = Number(query.get("page_size"));
  return { invalid: false, data: {
    page, page_size: size, total: items.length, items: items.slice((page - 1) * size, page * size),
  } };
}

test("sort discounted prices across API pages before pagination", async () => {
  for (const [sort, page, first] of [["asc", 1, 105], ["desc", 1, 104], ["desc", 2, 92]]) {
    const params = new URLSearchParams(`sort=price_${sort}&page=${page}&page_size=12`);
    const { data } = await catalogPage(params, legacy);
    assert.equal(data.items[0].id, first);
    assert.equal(data.total, 105);
    assert.equal(params.get("page_size"), "12");
  }
});

test("brand filter applies before paging and updates total", async () => {
  const params = new URLSearchParams("brand=b&sort=price_asc&page=1&page_size=12");
  const { data } = await catalogPage(params, legacy);
  assert.equal(data.total, 53);
  assert.equal(data.items[0].id, 105);
  assert.ok(data.items.every(item => item.brand.slug === "b"));
});

test("a more expensive available SKU uses its own price without changing the original page", async () => {
  const first = { ...items[0], max_price_minor: 45 };
  const page = { items: [first, items[1]], total: 2, page: 1, page_size: 12 };
  const { data } = await catalogPage(new URLSearchParams("sort=price_desc"),
    async () => ({ data: page, invalid: false }), async () => 45);
  assert.equal(data.items[0].matched_final_price_minor, 45);
  assert.equal(first.matched_final_price_minor, undefined);
});

test("use API ordering when it supports matched final prices", async () => {
  const params = new URLSearchParams("sort=price_desc&page=1&page_size=12");
  const result = await legacy(params);
  result.data.items = result.data.items.map(item => ({ ...item, matched_final_price_minor: 123 }));
  assert.equal(await catalogPage(params, async () => result), result);
});

test("avoid returning a partial page when an additional request fails", async () => {
  const params = new URLSearchParams("sort=price_asc&page=1&page_size=12");
  const result = await catalogPage(params, q => q.get("page") === "2" ? { invalid: false } : legacy(q));
  assert.equal(result.data, undefined);
});
