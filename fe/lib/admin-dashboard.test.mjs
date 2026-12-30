import assert from "node:assert/strict";
import test from "node:test";
import {
  analyticsPath,
  buildOrderStatusChartData,
  formatLowStockVariantLabel,
  recentOrderCustomerLabel,
  stockSummarySegments,
} from "./admin-dashboard.ts";

test("formatLowStockVariantLabel combines sku, size, and color cleanly", () => {
  assert.equal(
    formatLowStockVariantLabel({ sku: "MTB-M-BLK", size: "M", color: "Đen" }),
    "MTB-M-BLK · M / Đen",
  );
  assert.equal(
    formatLowStockVariantLabel({ sku: "ACC-01", size: null, color: "Đỏ" }),
    "ACC-01 · Đỏ",
  );
  assert.equal(
    formatLowStockVariantLabel({ sku: "ACC-02", size: null, color: null }),
    "ACC-02",
  );
  assert.equal(
    formatLowStockVariantLabel({
      sku: "EBIKE-01",
      size: null,
      color: null,
      options: { "Màu sắc": "Đen", Pin: "48V" },
    }),
    "EBIKE-01 · Đen / 48V",
  );
});

test("recentOrderCustomerLabel falls back cleanly from customer name to recipient to email", () => {
  assert.equal(
    recentOrderCustomerLabel({
      customer_name: " Nguyễn Văn A ",
      recipient_name: "Người nhận B",
      customer_email: "a@example.com",
    }),
    "Nguyễn Văn A",
  );
  assert.equal(
    recentOrderCustomerLabel({
      customer_name: null,
      recipient_name: "Người nhận B",
      customer_email: "a@example.com",
    }),
    "Người nhận B",
  );
  assert.equal(
    recentOrderCustomerLabel({
      customer_name: "",
      recipient_name: "  ",
      customer_email: "a@example.com",
    }),
    "a@example.com",
  );
});

test("stockSummarySegments computes SVG ring offsets without negative counts", () => {
  const result = stockSummarySegments({
    total_skus: 10,
    total_available: 42,
    healthy_skus: 6,
    low_stock_skus: 3,
    out_of_stock_skus: 1,
  });
  assert.equal(result.total, 10);
  assert.deepEqual(
    result.groups.map(({ count, start }) => ({ count, start })),
    [
      { count: 6, start: 0 },
      { count: 3, start: 6 },
      { count: 1, start: 9 },
    ],
  );
});

test("buildOrderStatusChartData localizes and sorts positive status counts", () => {
  const slices = buildOrderStatusChartData({
    PENDING_PAYMENT: 2,
    COMPLETED: 12,
    CANCELLED: 0,
    paid: 5,
  });
  assert.deepEqual(
    slices.map((s) => ({ status: s.status, label: s.label, count: s.count })),
    [
      { status: "COMPLETED", label: "Hoàn tất", count: 12 },
      { status: "PAID", label: "Đã thanh toán", count: 5 },
      { status: "PENDING_PAYMENT", label: "Chờ thanh toán", count: 2 },
    ],
  );
});

test("analyticsPath clamps allowed days values cleanly", () => {
  assert.equal(analyticsPath(7), "dashboard/analytics?days=7");
  assert.equal(analyticsPath(30), "dashboard/analytics?days=30");
  assert.equal(analyticsPath(90), "dashboard/analytics?days=90");
  assert.equal(analyticsPath(365), "dashboard/analytics?days=365");
  assert.equal(analyticsPath(999), "dashboard/analytics?days=30");
});
