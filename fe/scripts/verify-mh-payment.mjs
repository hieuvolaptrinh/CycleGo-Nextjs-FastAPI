// Exercise the production UI without charging a card or modifying a real order.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const { chromium } = await import(process.env.MH_PLAYWRIGHT_MODULE
  ? pathToFileURL(process.env.MH_PLAYWRIGHT_MODULE).href : "playwright");
const origin = process.env.MH_FRONTEND_URL || "http://localhost:3333";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const code = "CG-26122026-K7M3QX";
const user = { id: 1, role: "customer", full_name: "Minh Anh", email: "buyer@example.com" };
const address = { id: 1, label: "Nhà riêng", recipient_name: user.full_name, recipient_phone: "0900000000",
  address_text: "12 Trần Phú, Hải Châu", city: "Đà Nẵng", is_default: true };
const item = { id: 1, variant_id: 3, sku: "DEMO-PEDALS", product_name: "Bộ bàn đạp Trail Aero",
  color: "Đen", size: "M", quantity: 1, available_quantity: 8, unit_price_minor: 300000, line_subtotal_minor: 300000 };

async function verify(width) {
  const page = await browser.newPage({ viewport: { width, height: width === 375 ? 844 : 900 }, locale: "vi-VN" });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const serverNow = () => Date.now() + 3 * 3600_000;
  const order = {
    ...address, order_code: code, status: "PENDING_PAYMENT", payment_status: null, currency: "VND",
    quote_fingerprint: "test-quote", delivery_method: "standard", reservation_status: "held", payment_needs_review: false,
    shipping_address_text: address.address_text + ", " + address.city,
    created_at: new Date().toISOString(), expires_at: new Date(serverNow() + 35 * 60_000).toISOString(),
    subtotal_minor: 300000, discount_minor: 30000, shipping_fee_minor: 60000, total_minor: 330000,
    discounts: [{ promotion_id: 1, promotion_name: "Ưu đãi phụ kiện", amount_minor: 30000 }],
    items: [{ ...item, product_slug: "demo-pedals", image_url: "/images/cyclego/pedals.webp", sku_at_purchase: item.sku, product_name_at_purchase: item.product_name, size_at_purchase: "M", color_at_purchase: "Đen" }],
  };
  const sessions = [];
  let orders = 0;
  let resends = 0;
  let fail = true;
  let missing = false;
  const respond = (route, data, status = 200) => route.fulfill({ status,
    json: { success: status === 200, message: status === 200 ? "Success" : "stripe_checkout_failed", data } });
  await page.route("**/api/session/refresh", route => respond(route, {
    access_token: "test-token", session_id: "test", user_info: user, expiration: "2099-01-01T00:00:00",
  }));
  await page.route("**/api/v1/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice("/api/v1".length);
    switch (path) {
      case "/auth/me": return respond(route, user);
      case "/user/me/addresses": return respond(route, [address]);
      case "/cart": return respond(route, order.status === "PAID"
        ? { id: 1, items: [], subtotal_minor: 0 }
        : { id: 1, items: [item], subtotal_minor: 300000 });
      case "/orders/quote": return respond(route, { ...order, items: [item] });
      case "/orders":
        if (request.method() === "POST") {
          assert.equal(request.postDataJSON().expected_quote_fingerprint, order.quote_fingerprint);
          orders++;
          return respond(route, order);
        }
        return respond(route, { items: [{ ...order, item_count: 1 }], page: 1, page_size: 12, total: 1 });
      case "/orders/" + code: return missing ? respond(route, null, 404) :
        respond(route, { ...order, server_time: new Date(serverNow()).toISOString() });
      case "/orders/" + code + "/cancel":
        assert.equal(request.method(), "POST");
        Object.assign(order, { status: "CANCELLED", reservation_status: "released" });
        return respond(route, order);
      case "/orders/" + code + "/resend-email":
        assert.equal(request.method(), "POST");
        resends++;
        Object.assign(order, { email_status: "SENDING", can_resend_email: false });
        return respond(route, { email_status: "PENDING" });
      case "/payments/stripe/checkout-session":
        sessions.push([request.method(), request.headers().authorization, request.postDataJSON()]);
        if (fail) return respond(route, null, 502);
        order.payment_status = "PENDING";
        return respond(route, { session_id: "cs_test_demo", url: "https://checkout.stripe.com/c/pay/cs_test_demo" });
      default: return respond(route, {});
    }
  });
  await page.route("https://checkout.stripe.com/**", route => route.fulfill({ body: "Sandbox" }));
  const shot = async name => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
    const steps = page.getByRole("list", { name: "Các bước đặt hàng" });
    if (await steps.count()) {
      const tops = await steps.getByRole("listitem").evaluateAll(items => items.map(item => item.getBoundingClientRect().top));
      assert.equal(new Set(tops).size, 1, "Checkout steps must stay on one row");
      if (width === 375) {
        const chat = await page.getByRole("button", { name: "Mở trợ lý tư vấn CycleGo" }).boundingBox();
        const title = await page.getByRole("heading", { level: 1 }).boundingBox();
        assert.ok(chat.y + chat.height <= title.y, "Chat must not cover checkout content");
      }
    }
    if (process.env.MH_OUTPUT) await page.screenshot({ path: resolve(process.env.MH_OUTPUT, name + "-" + width + ".png"), fullPage: true });
  };
  const button = name => page.getByRole("button", { name });
  const heading = name => page.getByRole("heading", { name, exact: true }).waitFor();
  const detail = origin + "/account/orders/" + code;
  const result = origin + "/account/orders?order_code=" + code;
  const pay = button(/^Thanh toán$/);
  const retry = button("Thử thanh toán lại");
  const banner = page.getByRole("region", { name: "Kết quả thanh toán" });
  try {
    await page.goto(origin + "/cart");
    const checkout = page.getByRole("link", { name: "Tiếp tục xác nhận đơn" });
    await checkout.waitFor();
    await page.evaluate(() => document.fonts.ready);
    await shot("cart");
    await checkout.click();
    await button("Xác nhận và giữ hàng").waitFor();
    await shot("checkout");
    await button("Xác nhận và giữ hàng").click();
    await page.waitForURL(detail);
    await heading(code);
    await pay.waitFor();
    await page.getByRole("timer").filter({ hasText: /3[45]:/ }).waitFor();
    assert.equal(await button("Cập nhật trạng thái").count(), 0);
    assert.equal(await page.getByRole("link", { name: item.product_name }).getAttribute("href"), "/products/demo-pedals?variant_id=3");
    const steps = page.getByRole("list", { name: "Tiến độ đơn hàng" });
    if (width >= 768) {
      const tops = await steps.getByRole("listitem").evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().top));
      assert.equal(new Set(tops).size, 1);
    }
    await page.mouse.move(0, 0);
    const amount = page.getByRole("region", { name: "Giữ hàng" }).getByText(/330.000/);
    const price = await amount.boundingBox();
    const chat = await button("Mở trợ lý tư vấn CycleGo").boundingBox();
    assert.ok(price && (!chat || price.x + price.width <= chat.x || price.y >= chat.y + chat.height ||
      price.y + price.height <= chat.y), "Chat must not cover the amount");
    await page.locator('img[src="/images/cyclego/pedals.webp"]').evaluate(img => img.decode());
    await shot("order");
    await pay.click();
    await page.getByText(/Không thể mở Stripe/).waitFor();
    await shot("error");
    fail = false;
    await pay.dblclick();
    await page.waitForURL("https://checkout.stripe.com/**");
    assert.equal(sessions.length, 2);
    order.checkout_open = true;
    await page.goBack();
    await pay.waitFor();
    assert.ok(await pay.isEnabled());
    await pay.click();
    await page.waitForURL("https://checkout.stripe.com/**");
    order.items[0].image_url = "/images/not-found.webp";
    await page.goto(detail + "?cancelled=1");
    await page.getByText(/Bạn đã rời Stripe/).waitFor();
    await page.getByRole("link", { name: item.product_name }).waitFor();
    await shot("cancel");
    order.items[0].image_url = "/images/cyclego/pedals.webp";
    order.payment_status = "FAILED";
    await page.goto(result);
    await banner.getByText(/Thanh toán chưa thành công/).waitFor();
    await shot("failed");
    await banner.getByRole("link", { name: "Xem đơn hàng" }).click();
    await retry.waitFor();
    await shot("failed-detail");
    await page.route("**/payments/stripe/checkout-session", route => route.fulfill({
      status: 409, json: { success: false, message: "order_hold_too_short", data: null },
    }), { times: 1 });
    await retry.click();
    await page.getByText(/không đủ để mở phiên Stripe mới/).waitFor();
    await retry.click();
    await page.waitForURL("https://checkout.stripe.com/**");
    order.checkout_open = false;
    await page.goto(result);
    await banner.getByText(/Đang chờ xác nhận thanh toán/).waitFor();
    await shot("waiting");
    Object.assign(order, { status: "PAID", payment_status: "PAID", reservation_status: "captured" });
    await banner.getByText("Thanh toán thành công.").waitFor();
    await page.getByText("Thanh toán: Đã thanh toán").waitFor();
    await shot("paid");
    await page.reload();
    await banner.getByText("Thanh toán thành công.").waitFor();
    Object.assign(order, { email_status: "FAILED", can_resend_email: true });
    await page.reload();
    await button("Gửi lại email").waitFor();
    await shot("email-failed");
    await button("Gửi lại email").click();
    await heading("Đang gửi email xác nhận");
    Object.assign(order, { email_status: "SENT" });
    await heading("Đã gửi email xác nhận");
    assert.equal(resends, 1);
    assert.equal(await button("Gửi lại email").count(), 0);
    await shot("email-sent");
    await page.goto(origin + "/checkout/result/" + code);
    await page.waitForURL(result);
    await banner.getByText("Thanh toán thành công.").waitFor();
    await page.goto(origin + "/checkout/payment?order_code=" + code + "&cancelled=1");
    await heading(code);
    assert.equal(new URL(page.url()).pathname, "/account/orders/" + code);
    assert.equal(await pay.count() + await retry.count(), 0);
    for (const status of ["PAID", "PROCESSING", "SHIPPING", "COMPLETED"]) {
      order.status = status;
      await page.goto(detail);
      await heading(code);
      assert.equal(await pay.count() + await button(/^Hủy đơn$/).count(), 0);
      await shot(status.toLowerCase() + "-detail");
    }
    Object.assign(order, { status: "PENDING_PAYMENT", payment_status: "PENDING", reservation_status: "held", payment_needs_review: true });
    await page.goto(detail);
    await page.getByText(/CycleGo đang kiểm tra giao dịch/).waitFor();
    assert.equal(await pay.count(), 0);
    Object.assign(order, { payment_needs_review: false, checkout_open: false,
      expires_at: new Date(serverNow() - 1000).toISOString(), reservation_status: "expired" });
    await page.reload();
    await page.getByText("Đang xác nhận", { exact: true }).waitFor();
    assert.equal(await pay.count() + await button(/^Hủy đơn$/).count() + await page.getByText("Đã hết hạn").count(), 0);
    await shot("confirming");
    Object.assign(order, { payment_status: null, reservation_status: "held", expires_at: new Date(serverNow() + 3500).toISOString() });
    await page.reload();
    await page.getByRole("timer").filter({ hasText: "Sắp hết hạn giữ hàng" }).waitFor();
    await pay.waitFor({ state: "hidden" });
    await page.getByText("Đã hết hạn", { exact: true }).waitFor();
    assert.equal(await page.getByRole("link", { name: "Đặt lại" }).getAttribute("href"), "/cart");
    await shot("expired");
    Object.assign(order, { expires_at: new Date(serverNow() + 600000).toISOString() });
    await page.reload();
    await button(/^Hủy đơn$/).click();
    await button("Giữ đơn").waitFor();
    await shot("confirm-cancel");
    await button("Giữ đơn").click();
    await pay.waitFor();
    await button(/^Hủy đơn$/).click();
    await button("Xác nhận hủy").click();
    await page.getByText("Đã hủy", { exact: true }).waitFor();
    assert.equal(await steps.count(), 0);
    await shot("cancelled");
    missing = true;
    await page.goto(detail);
    await page.getByText(/Không tìm thấy đơn hàng/).first().waitFor();
    await page.goto(origin + "/account/orders?payment=success&order_code=invalid");
    await heading("Lịch sử đơn hàng");
    assert.equal(await banner.count(), 0);
    assert.equal(orders, 1);
    assert.deepEqual(sessions, Array(4).fill(["POST", "Bearer test-token", { order_code: code }]));
    assert.deepEqual(errors, []);
    console.log(width, "passed");
  } catch (error) {
    console.error(width, page.url(), errors, (await page.locator("body").innerText()).slice(0, 600));
    throw error;
  } finally {
    await page.close();
  }
}

try {
  for (const width of [375, 768, 1440]) await verify(width);
} finally {
  await browser.close();
}
