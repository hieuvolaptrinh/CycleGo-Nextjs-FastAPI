import test from "node:test"
import assert from "node:assert/strict"
import { loadCartSuggestions, suggestionPath } from "./cart-suggestions.ts"

const bike = { slug: "trail-x1", in_stock: true, matching_in_stock: true, matched_variant_id: 42 }

test("empty cart asks for four available products and opens the matching SKU", async () => {
  const signal = new AbortController().signal
  let call
  const picks = await loadCartSuggestions(async (path, init) => {
    call = { path, signal: init.signal }
    return { items: [
      { ...bike, in_stock: false }, { ...bike, matching_in_stock: false },
      { ...bike, matched_variant_id: null }, bike,
      ...[1, 2, 3, 4].map(id => ({ ...bike, slug: "item-" + id, matched_variant_id: id })),
    ] }
  }, signal)
  assert.deepEqual(call, { path: "/products?in_stock=true&page_size=4", signal })
  assert.deepEqual(picks.map(item => item.matched_variant_id), [42, 1, 2, 3])
  assert.equal(suggestionPath(picks[0]), "/products/trail-x1?variant_id=42")
})

test("empty or unavailable catalog hides suggestions without sample products", async () => {
  const signal = new AbortController().signal
  assert.deepEqual(await loadCartSuggestions(async () => ({ items: [] }), signal), [])
  assert.deepEqual(await loadCartSuggestions(async () => { throw new Error("offline") }, signal), [])
})
