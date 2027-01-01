import assert from "node:assert/strict";
import test from "node:test";
import {
  RECENTLY_VIEWED_KEY,
  RECENTLY_VIEWED_LIMIT,
  addViewed,
  parseViewed,
  recordView,
  viewedProduct,
} from "./recently-viewed.ts";

function memoryStorage(initial) {
  const data = new Map(initial === undefined ? [] : [[RECENTLY_VIEWED_KEY, initial]]);
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    read: () => JSON.parse(data.get(RECENTLY_VIEWED_KEY)),
  };
}

test("addViewed puts the newest product first without repeating it", () => {
  assert.deepEqual(addViewed([], "trail-x1"), ["trail-x1"]);
  assert.deepEqual(addViewed(["road-a", "trail-x1"], "trail-x1"), ["trail-x1", "road-a"]);
  assert.deepEqual(addViewed(["road-a"], "Not A Slug"), ["road-a"]);
});

test("addViewed keeps only the most recent products", () => {
  const slugs = Array.from({ length: RECENTLY_VIEWED_LIMIT + 3 }, (_, index) => `bike-${index}`);
  const viewed = slugs.reduce(addViewed, []);
  assert.equal(viewed.length, RECENTLY_VIEWED_LIMIT);
  assert.equal(viewed[0], `bike-${RECENTLY_VIEWED_LIMIT + 2}`);
  assert.ok(!viewed.includes("bike-0"));
});

test("parseViewed drops damaged or foreign data", () => {
  assert.deepEqual(parseViewed(null), []);
  assert.deepEqual(parseViewed("{not json"), []);
  assert.deepEqual(parseViewed('{"slug":"trail-x1"}'), []);
  assert.deepEqual(parseViewed('["trail-x1", 7, "../admin", "trail-x1", "road-a"]'), ["trail-x1", "road-a"]);
});

test("recordView saves the visit and returns the products seen before it", () => {
  const storage = memoryStorage('["road-a","trail-x1","helmet"]');
  assert.deepEqual(recordView(storage, "trail-x1"), ["road-a", "helmet"]);
  assert.deepEqual(storage.read(), ["trail-x1", "road-a", "helmet"]);
  // A second run on the same page, as React does in development, changes nothing.
  assert.deepEqual(recordView(storage, "trail-x1"), ["road-a", "helmet"]);
  assert.deepEqual(storage.read(), ["trail-x1", "road-a", "helmet"]);
});

test("recordView returns nothing when storage is blocked", () => {
  const blocked = {
    getItem: () => { throw new Error("blocked"); },
    setItem: () => { throw new Error("blocked"); },
  };
  assert.deepEqual(recordView(blocked, "trail-x1"), []);
});

test("viewedProduct shows the lowest current price and a cover photo", () => {
  const detail = {
    name: "Trail X1",
    slug: "trail-x1",
    image_urls: [],
    variants: [
      { unit_price_minor: 12_000_000, final_price_minor: null, image_urls: [] },
      { unit_price_minor: 13_000_000, final_price_minor: 11_700_000, image_urls: ["/m.webp"] },
    ],
  };
  assert.deepEqual(viewedProduct(detail), {
    name: "Trail X1", slug: "trail-x1", image: "/m.webp", price: 11_700_000, from: true,
  });
  assert.equal(viewedProduct({ ...detail, image_urls: ["/cover.webp"] }).image, "/cover.webp");
  assert.equal(viewedProduct({ ...detail, variants: detail.variants.slice(0, 1) }).from, false);
  assert.equal(viewedProduct({ ...detail, variants: [] }), null);
});
