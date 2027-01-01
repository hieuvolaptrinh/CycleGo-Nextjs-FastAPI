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
    async () => ({ data: page, invalid: false }), async () => [
      { id: 1, unit_price_minor: 10, final_price_minor: 10, available_quantity: 0, image_urls: [] },
      { id: 2, unit_price_minor: 45, final_price_minor: 45, available_quantity: 1, image_urls: [] },
    ]);
  assert.equal(data.items[0].matched_final_price_minor, 45);
  assert.equal(first.matched_final_price_minor, undefined);
});

test("recover a discounted SKU omitted by legacy bounds and check stock on that same SKU", async () => {
  const params = new URLSearchParams("min_price=75&max_price=75&brand=b&sort=price_desc");
  const card = { ...items[0], min_price_minor: 100, max_price_minor: 100, min_final_price_minor: 75 };
  const load = async q => {
    const rows = q.has("min_price") || q.has("max_price") ? [] : [card];
    return { data: { items: rows, page: 1, page_size: 12, total: rows.length }, invalid: false };
  };
  const variants = async () => [
    { id: 1, unit_price_minor: 100, final_price_minor: 100, available_quantity: 3, image_urls: [] },
    { id: 2, unit_price_minor: 100, final_price_minor: 75, available_quantity: 0, image_urls: ["red"] },
  ];
  const { data } = await catalogPage(params, load, variants);
  assert.equal(data.items[0].matched_variant_id, 2);
  assert.equal(data.items[0].image_url, "red");
  assert.equal(data.items[0].matched_final_price_minor, 75);
  params.set("in_stock", "true");
  assert.equal((await catalogPage(params, load, variants)).data.total, 0);
});

test("an empty range from an updated API needs no extra requests", async () => {
  let calls = 0;
  const result = { data: { items: [], total: 0, price_filter_basis: "final" }, invalid: false };
  assert.equal(await catalogPage(new URLSearchParams("max_price=0"), async () => {
    calls++;
    return result;
  }), result);
  assert.equal(calls, 1);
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
