import assert from "node:assert/strict";
import test from "node:test";
import { rewriteSessionSetCookie } from "./session-cookie.ts";

test("rewriteSessionSetCookie scopes path and preserves Secure on HTTPS origins", () => {
  const upstream = "cyclego_refresh=abc.def; HttpOnly; Path=/api; SameSite=lax; Secure";
  assert.equal(
    rewriteSessionSetCookie(upstream, true),
    "cyclego_refresh=abc.def; HttpOnly; Path=/api/session; SameSite=lax; Secure",
  );
});

test("rewriteSessionSetCookie adds Secure on HTTPS origins when omitted upstream", () => {
  const upstream = "cyclego_refresh=abc.def; HttpOnly; Path=/api; SameSite=lax";
  assert.equal(
    rewriteSessionSetCookie(upstream, true),
    "cyclego_refresh=abc.def; HttpOnly; Path=/api/session; SameSite=lax; Secure",
  );
});

test("rewriteSessionSetCookie strips Secure on plain HTTP origins so refresh cookies persist locally", () => {
  const upstream = "cyclego_refresh=abc.def; HttpOnly; Path=/api; SameSite=lax; Secure";
  assert.equal(
    rewriteSessionSetCookie(upstream, false),
    "cyclego_refresh=abc.def; HttpOnly; Path=/api/session; SameSite=lax",
  );
});
