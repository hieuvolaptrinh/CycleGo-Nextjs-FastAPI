import assert from "node:assert/strict";
import test from "node:test";
import {
  adminCustomerListPath,
  customerDisplayName,
  customerEmptyMessage,
  vipTierMeta,
} from "./admin-customer.ts";

test("adminCustomerListPath trims query and encodes pagination cleanly", () => {
  assert.equal(adminCustomerListPath("", 1), "customers?page=1&page_size=20");
  assert.equal(adminCustomerListPath("   ", 2, 12), "customers?page=2&page_size=12");
  const params = new URLSearchParams(
    adminCustomerListPath("  vip+buyer@example.com ", 1, 20).split("?")[1],
  );
  assert.deepEqual(Object.fromEntries(params), {
    page: "1",
    page_size: "20",
    q: "vip+buyer@example.com",
  });
});

test("customerDisplayName falls back from full_name to email to numeric ID", () => {
  assert.equal(
    customerDisplayName({ id: 5, full_name: " Nguyễn Văn A ", email: "a@example.com" }),
    "Nguyễn Văn A",
  );
  assert.equal(
    customerDisplayName({ id: 5, full_name: "   ", email: "a@example.com" }),
    "a@example.com",
  );
  assert.equal(
    customerDisplayName({ id: 5, full_name: null, email: null }),
    "Khách hàng #5",
  );
});

test("vipTierMeta formats default zero-spend tier and reached VIP tier cleanly", () => {
  assert.deepEqual(vipTierMeta(null), {
    code: "MEMBER",
    label: "Mặc định",
    tone: "member",
    thresholdHint: "Chưa đạt ngưỡng VIP",
  });
  assert.deepEqual(vipTierMeta({ id: 1, code: "MEMBER", min_completed_spend_minor: 0 }), {
    code: "MEMBER",
    label: "Thành viên",
    tone: "member",
    thresholdHint: "Hạng mặc định",
  });
  const vip1 = vipTierMeta({ id: 2, code: "VIP1", min_completed_spend_minor: 10_000_000 });
  assert.equal(vip1.code, "VIP1");
  assert.equal(vip1.label, "VIP1");
  assert.equal(vip1.tone, "vip");
  assert.match(vip1.thresholdHint, /10\.000\.000/);
});

test("customerEmptyMessage reflects active search keyword", () => {
  assert.match(customerEmptyMessage("vip@example.com"), /vip@example\.com/);
  assert.equal(customerEmptyMessage("   "), "Chưa có khách hàng ở trang này.");
});
