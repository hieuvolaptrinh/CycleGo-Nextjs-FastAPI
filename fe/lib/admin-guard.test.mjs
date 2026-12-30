import assert from "node:assert/strict";
import test from "node:test";
import {
  ADMIN_DEFAULT_PATH,
  adminSignInUrl,
  evaluateAdminAccess,
  postSignInPath,
  sessionRecheckDelay,
  safeAdminReturnPath,
} from "./admin-guard.ts";

test("evaluateAdminAccess authorizes admin users", () => {
  const admin = { id: 1, role: "admin", full_name: "Vy Hau", email: "admin@cyclego.vn" };
  const result = evaluateAdminAccess(admin);
  assert.deepEqual(result, { status: "authorized", user: admin });
});

test("evaluateAdminAccess forbids customer and unknown non-admin roles", () => {
  const customer = { id: 2, role: "customer", full_name: "Khach", email: "user@cyclego.vn" };
  assert.deepEqual(evaluateAdminAccess(customer), { status: "forbidden", user: customer });
  const staff = { id: 3, role: "staff", full_name: null, email: "staff@cyclego.vn" };
  assert.deepEqual(evaluateAdminAccess(staff), { status: "forbidden", user: staff });
});

test("evaluateAdminAccess marks missing user as unauthenticated missing", () => {
  assert.deepEqual(evaluateAdminAccess(null), {
    status: "unauthenticated",
    reason: "missing",
  });
});

test("evaluateAdminAccess marks 401 and revoked-session 403 as expired", () => {
  assert.deepEqual(evaluateAdminAccess(null, { status: 401, message: "Unauthorized" }), {
    status: "unauthenticated",
    reason: "expired",
  });
  assert.deepEqual(evaluateAdminAccess(null, { status: 403, message: "Session revoked" }), {
    status: "unauthenticated",
    reason: "expired",
  });
});

test("evaluateAdminAccess returns error state for 5xx or network failures", () => {
  const result = evaluateAdminAccess(null, { status: 502, message: "API unreachable" });
  assert.deepEqual(result, { status: "error", message: "API unreachable" });
});

test("safeAdminReturnPath keeps valid /admin paths and queries", () => {
  for (const path of ["/admin", "/admin/products?page=2", "/admin/orders/CG-123#items"]) {
    assert.equal(safeAdminReturnPath(path), path);
  }
  assert.equal(safeAdminReturnPath("/admin/orders/../products"), "/admin/products");
});

test("safeAdminReturnPath rejects non-admin, external, and sign-in paths", () => {
  for (const path of [
    null,
    undefined,
    "/",
    "/products",
    "/admin/sign-in",
    "/admin/sign-in/?next=/admin",
    "https://evil.example/admin",
    "//evil.example/admin",
    "/admin/%2f..//evil",
    "/admin%2Fproducts",
    "/%61dmin/orders",
    "/admin\\evil",
  ]) {
    assert.equal(safeAdminReturnPath(path), ADMIN_DEFAULT_PATH);
  }
});

test("schedule idle verification at expiration with a five minute cap", () => {
  const token = (exp) => `header.${Buffer.from(JSON.stringify({ exp })).toString("base64url")}.sig`;
  assert.equal(sessionRecheckDelay(token(105), 100000), 5000);
  assert.equal(sessionRecheckDelay(token(99), 100000), 1000);
  assert.equal(sessionRecheckDelay(token(800), 100000), 300000);
  assert.equal(sessionRecheckDelay("invalid"), 300000);
});

test("shared sign-in preserves admin destinations and expiration notice", () => {
  const next = "/admin/orders?page=2#list";
  const url = new URL(adminSignInUrl(next, "expired"), "https://cyclego.invalid");
  assert.equal(url.pathname, "/sign-in");
  assert.equal(url.searchParams.get("next"), next);
  assert.equal(url.searchParams.get("reason"), "expired");
  assert.equal(adminSignInUrl("/admin/sign-in", "unexpected"), adminSignInUrl("/admin"));
});

test("postSignInPath always routes admins to /admin while keeping customer flows intact", () => {
  assert.equal(postSignInPath("admin", "/"), "/admin");
  assert.equal(postSignInPath("admin", ""), "/admin");
  assert.equal(postSignInPath("admin", "/admin/orders?page=2"), "/admin/orders?page=2");
  assert.equal(postSignInPath("admin", "/admin/sign-in"), "/admin");
  assert.equal(postSignInPath("admin", "/checkout"), "/admin");
  assert.equal(postSignInPath("customer", "/"), "/");
  assert.equal(postSignInPath("customer", "/checkout"), "/checkout");
  assert.equal(postSignInPath("customer", "/admin"), "/admin");
  assert.equal(postSignInPath(undefined, "/"), "/");
});
