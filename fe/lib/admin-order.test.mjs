import test from "node:test";
import assert from "node:assert/strict";
import {
  adminOrderListPath,
  orderCustomerName,
  orderEmptyMessage,
  orderStatusMeta,
  totalOrderPages,
} from "./admin-order.ts";

test("adminOrderListPath encodes search, status filter, and pagination cleanly", () => {
  assert.equal(adminOrderListPath("   ", "", 1), "orders?page=1&page_size=20");
  const params = new URLSearchParams(
    adminOrderListPath("  DEMO-2026  ", "PAID", 2, 12).split("?")[1],
  );
  assert.deepEqual(Object.fromEntries(params), {
    page: "2",
    page_size: "12",
    q: "DEMO-2026",
    status: "PAID",
  });
  assert.equal(adminOrderListPath("", "SHIPPING", 0), "orders?page=1&page_size=20&status=SHIPPING");
});

test("orderStatusMeta normalizes uppercase and lowercase lifecycle states", () => {
  assert.deepEqual(orderStatusMeta("paid"), {
    value: "PAID",
    label: "Đã thanh toán",
    tone: "success",
  });
  assert.deepEqual(orderStatusMeta("PENDING_PAYMENT"), {
    value: "PENDING_PAYMENT",
    label: "Chờ thanh toán",
    tone: "warning",
  });
  assert.deepEqual(orderStatusMeta("CANCELLED"), {
    value: "CANCELLED",
    label: "Đã hủy",
    tone: "muted",
  });
  assert.equal(orderStatusMeta("CUSTOM").label, "CUSTOM");
});

test("orderCustomerName falls back cleanly from full_name to recipient_name to email", () => {
  assert.equal(
    orderCustomerName({
      recipient_name: "Người nhận",
      customer: { id: 1, email: "a@example.com", full_name: "Trần Minh A" },
    }),
    "Trần Minh A",
  );
  assert.equal(
    orderCustomerName({
      recipient_name: "Người nhận",
      customer: { id: 2, email: "b@example.com", full_name: null },
    }),
    "Người nhận",
  );
  assert.equal(
    orderCustomerName({
      recipient_name: "   ",
      customer: { id: 3, email: "c@example.com", full_name: null },
    }),
    "c@example.com",
  );
});

test("orderEmptyMessage reflects active search and status filters", () => {
  assert.match(orderEmptyMessage("DEMO-", "PAID"), /DEMO-/);
  assert.match(orderEmptyMessage("DEMO-", "PAID"), /đã thanh toán/i);
  assert.match(orderEmptyMessage("", "CANCELLED"), /đã hủy/i);
  assert.equal(orderEmptyMessage("", ""), "Chưa có đơn hàng nào được tạo.");
  assert.equal(totalOrderPages(0, 20), 1);
  assert.equal(totalOrderPages(41, 20), 3);
});
