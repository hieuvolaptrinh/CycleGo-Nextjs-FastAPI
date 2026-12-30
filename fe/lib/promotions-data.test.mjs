import test from "node:test";
import assert from "node:assert/strict";
import { readPromotions } from "../components/section/user/promotions/promotions-data.ts";

const bike = {
  product_slug: "trail",
  product_name: "Trail",
  product_type: "bicycle",
  image_url: "/bike.webp",
  in_stock: true,
  variant_id: 2,
  original_price_minor: 5000000,
  final_price_minor: 4500000,
};

const sale = { id: 1, name: "Sale", ends_at: "2030-01-01T00:00:00Z" };

test("one fresh request selects the catalog variant and its actual sale price and image", async (t) => {
  const variants = [
    { ...bike, variant_id: 1, in_stock: false, original_price_minor: 4000000, final_price_minor: 3600000 },
    { ...bike, variant_id: 3, image_url: "/other.webp" },
    bike,
    { ...bike, variant_id: 4, original_price_minor: 6000000, final_price_minor: 5400000 },
    { ...bike, variant_id: 5, product_slug: "light", product_name: "Light", product_type: "accessory",
      in_stock: false, image_url: null, original_price_minor: 100000, final_price_minor: 0 },
  ];
  const request = t.mock.method(globalThis, "fetch", async () => Response.json({ data: [{ ...sale, variants }] }));
  const result = await readPromotions();
  assert.equal(request.mock.callCount(), 1);
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(new URL(url).pathname, "/api/v1/promotions");
  assert.equal(options.cache, "no-store");
  assert.deepEqual(result, [{
    id: 1, name: "Sale", endsAt: sale.ends_at,
    items: [
      { slug: "trail", name: "Trail", image: "/bike.webp", price: 4500000, originalPrice: 5000000,
        variantId: 2, inStock: true, type: "bike" },
      { slug: "light", name: "Light", image: null, price: 0, originalPrice: 100000,
        variantId: 5, inStock: false, type: "part" },
    ],
  }]);
});

test("no active sales is distinct from network, HTTP and invalid response errors", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () => Response.json({ data: [] }));
  assert.deepEqual(await readPromotions(), []);
  request.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  assert.equal(await readPromotions(), null);
  request.mock.mockImplementation(async () => Response.json({ data: [{ ...sale, variants: [{}] }] }));
  assert.equal(await readPromotions(), null);
  request.mock.mockImplementation(async () => { throw new Error("offline"); });
  assert.equal(await readPromotions(), null);
});
