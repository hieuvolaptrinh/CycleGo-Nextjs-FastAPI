import assert from "node:assert/strict";
import test from "node:test";
import { homeCategories } from "./home-categories.ts";

test("bike tiles keep the API labels and slugs, independent of order", () => {
  const gravel = { name: "Xe gravel", slug: "gravel-adventure" };
  const road = { name: "Xe đạp đường trường", slug: "road-race" };
  const mtb = { name: "Xe địa hình", slug: "demo-mtb" };
  const result = homeCategories([mtb, { name: "Mũ Road", slug: "road-helmet" }, road, gravel]);
  assert.deepEqual(result.map(({ name, image, href }) => [name, image, href]), [
    [gravel.name, "gravel", "/products?type=bike&category=gravel-adventure"],
    [road.name, "road", "/products?type=bike&category=road-race"],
    [mtb.name, "trail", "/products?type=bike&category=demo-mtb"],
  ]);
});

test("empty or partial catalogs never invent a slug or duplicate a tile", () => {
  assert.deepEqual(homeCategories([]), []);
  const result = homeCategories([
    { name: "Road", slug: "" },
    { name: "Xe đạp thể thao", slug: "mtb" },
    { name: "Mountain Bikes", slug: "trail&sale=1" },
  ]);
  assert.equal(result.length, 1);
  assert.equal(result[0].href, "/products?type=bike&category=trail%26sale%3D1");
});

test("recognized slugs support alternative display names", () => {
  const [tile] = homeCategories([{ name: "Xe thể thao", slug: "xe-duong-truong" }]);
  assert.equal(tile.image, "road");
  assert.equal(tile.name, "Xe thể thao");
});
