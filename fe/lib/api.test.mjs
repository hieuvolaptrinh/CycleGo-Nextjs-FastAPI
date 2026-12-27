import assert from "node:assert/strict";
import test from "node:test";
import { apiRequest, ApiRequestError } from "./api/client.ts";
import { adminPath, createAdminApi } from "./api/admin.ts";

function fixture(t, respond) {
  let token = "first-session";
  const fetch = t.mock.method(globalThis, "fetch", respond);
  const admin = createAdminApi(apiRequest, ApiRequestError, () => token, () => { token = null; });
  return { admin, fetch, read: () => token, switchTo: (value) => { token = value; } };
}

test("admin paths retain query parameters and stay in /admin", () => {
  assert.equal(adminPath("/products?page=2"), "/admin/products?page=2");
  assert.equal(adminPath("orders?q=a?b&status=new"), "/admin/orders?q=a?b&status=new");
  assert.equal(adminPath("/api/v1/admin/orders/CG-1/status"), "/admin/orders/CG-1/status");
  for (const path of ["", "/", "../users", "/%2e%2e/users", "/a%2fb", "/a%5cb", "/bad%", "/x#frag", "//x"]) {
    assert.throws(() => adminPath(path));
  }
});

test("helper uses the shared client, current bearer token and envelope", async (t) => {
  const { admin, fetch, switchTo } = fixture(t, async () => Response.json({
    success: true, message: "Success", data: { total: 2 }, errors: null,
  }));
  assert.deepEqual(await admin.get("categories?page=1"), { total: 2 });
  const [url, init] = fetch.mock.calls[0].arguments;
  assert.equal(new URL(url).pathname + new URL(url).search, "/api/v1/admin/categories?page=1");
  assert.equal(init.headers.get("Authorization"), "Bearer first-session");
  assert.equal(init.cache, "no-store");
  switchTo("second-session");
  await admin.patch("orders/CG-01/status", { status: "shipped" });
  const [, patch] = fetch.mock.calls[1].arguments;
  assert.equal(patch.method, "PATCH");
  assert.equal(patch.headers.get("Authorization"), "Bearer second-session");
  assert.equal(patch.headers.get("Content-Type"), "application/json");
  assert.deepEqual(JSON.parse(patch.body), { status: "shipped" });
});

test("401 clears the current login, a missing session makes no request", async (t) => {
  const { admin, fetch, read } = fixture(t, async () => new Response(null, { status: 401 }));
  await assert.rejects(admin.get("orders"), { code: "UNAUTHORIZED", status: 401 });
  assert.equal(read(), null);
  await assert.rejects(admin.get("products"), { status: 401 });
  assert.equal(fetch.mock.callCount(), 1);
});

test("a late 401 cannot log out a different account", async (t) => {
  const { admin, switchTo, read } = fixture(t, async () => new Response(null, { status: 401 }));
  const pending = admin.get("orders");
  switchTo("second-session");
  await assert.rejects(pending, { status: 401 });
  assert.equal(read(), "second-session");
});

test("403 preserves the session and exposes the permission error", async (t) => {
  const { admin, read } = fixture(t, async () => Response.json({
    success: false, message: "Admin access required", data: null, errors: null,
  }, { status: 403 }));
  await assert.rejects(admin.get("promotions"), { code: "FORBIDDEN", status: 403, message: "Admin access required" });
  assert.equal(read(), "first-session");
});

test("validation details survive the shared error mapping", async (t) => {
  const errors = [{ field: "category", message: "Danh mục còn sản phẩm" }];
  const { admin } = fixture(t, async () => Response.json({
    success: false, message: "Conflict", data: null, errors,
  }, { status: 409 }));
  await assert.rejects(admin.delete("categories/1"), { status: 409, errors });
});

test("204 and empty 200 envelope indicate a successful delete", async (t) => {
  const { admin, fetch } = fixture(t, async () => new Response(null, { status: 204 }));
  assert.equal(await admin.delete("products/1"), undefined);
  fetch.mock.mockImplementation(async () => Response.json({
    success: true, message: "Success", data: null, errors: null,
  }));
  assert.equal(await admin.delete("promotions/1"), undefined);
});

test("network outages and malformed responses keep the current session", async (t) => {
  const { admin, fetch, read } = fixture(t, async () => { throw new TypeError("offline"); });
  await assert.rejects(admin.get("products"), { code: "NETWORK_ERROR" });
  fetch.mock.mockImplementation(async () => Response.json({ success: true }));
  await assert.rejects(admin.get("products"), { status: 502 });
  assert.equal(read(), "first-session");
});

test("admin.post forwards FormData without setting a JSON content-type", async (t) => {
  const { admin, fetch } = fixture(t, async () => Response.json({
    success: true, message: "Created", data: { url: "https://cdn.cyclego.test/bike.png" }, errors: null,
  }, { status: 201 }));
  const form = new FormData();
  form.append("file", new Blob(["abc"], { type: "image/png" }), "bike.png");
  const result = await admin.post("uploads/images", form);
  assert.deepEqual(result, { url: "https://cdn.cyclego.test/bike.png" });
  const [, init] = fetch.mock.calls[0].arguments;
  assert.equal(init.method, "POST");
  assert.equal(init.body instanceof FormData, true);
  assert.equal(init.headers.get("Content-Type"), null);
});
