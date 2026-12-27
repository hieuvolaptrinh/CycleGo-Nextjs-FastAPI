import assert from "node:assert/strict";
import test from "node:test";
import { addressLabel, customerMessage } from "./storefront/display-text.ts";

test("only translate the default address label", () => {
  assert.equal(addressLabel("Home"), "Nhà riêng");
  assert.equal(addressLabel("Home Studio"), "Home Studio");
  assert.equal(addressLabel("Cơ quan"), "Cơ quan");
});

test("localize known API and network errors", () => {
  assert.match(customerMessage(new Error("insufficient_stock"), ""), /Không đủ hàng/);
  assert.match(customerMessage("Failed to fetch", ""), /kiểm tra mạng/);
});

test("retain Vietnamese messages and use a fallback for unrecognized errors", () => {
  const fallback = "Vui lòng thử lại.";
  const message = "Số điện thoại chưa hợp lệ.";
  assert.equal(customerMessage(new Error(message), fallback), message);
  for (const err of [null, "unknown_code", new Error("Internal server error")]) {
    assert.equal(customerMessage(err, fallback), fallback);
  }
});
