import assert from "node:assert/strict";
import test from "node:test";
import { safeReturnPath, readOAuthAttempt } from "./return-path.ts";

test("keeps internal destinations and their query and fragment", () => {
  for (const path of ["/checkout?step=2#delivery", "/account/orders/CG-123/invoice", "/products/teal%20bike", "/cart"]) {
    assert.equal(safeReturnPath(path), path);
  }
  assert.equal(safeReturnPath("/a/../cart"), "/cart");
});

test("rejects external destinations, including paths that normalize to an authority", () => {
  for (const path of ["https://example.com", "//example.com", "/a/..//example.com", "/%2fexample.com", "/%5cexample.com", "/%2e%2e/%2Fexample.com", "javascript:alert(1)"]) {
    assert.equal(safeReturnPath(path), "/");
  }
});

test("uses the storefront home for missing, malformed, recursive, or account landing destinations", () => {
  for (const path of [null, "/broken%", "/sign-up?next=/checkout", "/sign-in/", "/account", "/account/?tab=profile"]) {
    assert.equal(safeReturnPath(path), "/");
  }
});


test("OAuth rejects malformed, expired and unsupported login attempts", () => {
  const now = 1_000_000;
  for (const input of [null, "broken", "null", JSON.stringify({ provider: "other", startedAt: now }),
    JSON.stringify({ provider: "google", startedAt: now - 600_001 }),
    JSON.stringify({ provider: "facebook", startedAt: now + 1 }),
    JSON.stringify({ provider: "google", startedAt: "1000000" })]) {
    assert.equal(readOAuthAttempt(input, now), null);
  }
});

test("OAuth preserves safe destinations and rejects callback loops", () => {
  for (const provider of ["google", "facebook"]) {
    assert.deepEqual(readOAuthAttempt(JSON.stringify({ provider, next: "/checkout?step=2", startedAt: 100 }), 200),
      { provider, next: "/checkout?step=2", startedAt: 100 });
    for (const next of ["https://example.com", "/auth/callback", "/auth/callback#code=bad"]) {
      assert.equal(readOAuthAttempt(JSON.stringify({ provider, next, startedAt: 100 }), 200).next, "/");
    }
  }
});
