import assert from "node:assert/strict";
import test from "node:test";
import { safeReturnPath } from "./return-path.ts";

test("keeps internal destinations and their query and fragment", () => {
  for (const path of ["/checkout?step=2#delivery", "/account/orders/CG-123/invoice", "/products/teal%20bike", "/cart"]) {
    assert.equal(safeReturnPath(path), path);
  }
  assert.equal(safeReturnPath("/a/../cart"), "/cart");
});

test("rejects external destinations, including paths that normalize to an authority", () => {
  for (const path of ["https://example.com", "//example.com", "/a/..//example.com", "/%2fexample.com", "/%5cexample.com", "/%2e%2e/%2Fexample.com", "javascript:alert(1)"]) {
    assert.equal(safeReturnPath(path), "/account");
  }
});

test("falls back from missing, malformed, or recursive destinations", () => {
  for (const path of [null, "/broken%", "/sign-up?next=/checkout", "/sign-in/"]) {
    assert.equal(safeReturnPath(path), "/account");
  }
});
