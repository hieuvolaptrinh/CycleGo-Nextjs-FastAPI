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
const item = { id: 1, variant_id: 3, sku: "DEMO-HELMET", product_name: "Mũ bảo hiểm Trail Aero",
  color: "Đen", size: "M", quantity: 1, available_quantity: 8, unit_price_minor: 300000, line_subtotal_minor: 300000 };

async function verify(width) {
  const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 }, locale: "vi-VN" });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const order = {
    ...address, order_code: code, status: "PENDING_PAYMENT", payment_status: null, currency: "VND",
    quote_fingerprint: "test-quote", delivery_method: "standard", reservation_status: "held", payment_needs_review: false,
    shipping_address_text: address.address_text + ", " + address.city,
    created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 900000).toISOString(),
    subtotal_minor: 300000, discount_minor: 30000, shipping_fee_minor: 60000, total_minor: 330000,
    discounts: [{ promotion_id: 1, promotion_name: "Ưu đãi phụ kiện", amount_minor: 30000 }],
    items: [{ ...item, sku_at_purchase: item.sku, product_name_at_purchase: item.product_name, size_at_purchase: "M", color_at_purchase: "Đen" }],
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
      case "/cart": return respond(route, { id: 1, items: [item], subtotal_minor: 300000 });
      case "/orders/quote": return respond(route, { ...order, items: [item] });
      case "/orders":
        if (request.method() === "POST") {
          assert.equal(request.postDataJSON().expected_quote_fingerprint, order.quote_fingerprint);
          orders++;
        }
        return respond(route, order);
      case "/orders/" + code: return missing ? respond(route, null, 404) : respond(route, order);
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
      if (width === 390) {
        const chat = await page.getByRole("button", { name: "Mở trợ lý tư vấn CycleGo" }).boundingBox();
        const title = await page.getByRole("heading", { level: 1 }).boundingBox();
        assert.ok(chat.y + chat.height <= title.y, "Chat must not cover checkout content");
      }
    }
    if (process.env.MH_OUTPUT) await page.screenshot({ path: resolve(process.env.MH_OUTPUT, name + "-" + width + ".png"), fullPage: true });
  };
  const button = name => page.getByRole("button", { name });
  const heading = name => page.getByRole("heading", { name, exact: true }).waitFor();
  const layout = () => page.getByRole("main").evaluate(main => {
    const title = main.querySelector("h1");
    const summary = main.querySelector("aside");
    const action = summary.querySelector("a,button");
    const style = getComputedStyle(title);
    return {
      left: title.getBoundingClientRect().left,
      font: [style.fontFamily, style.fontSize, style.fontWeight],
      background: getComputedStyle(main).backgroundColor,
      summaryLeft: summary.getBoundingClientRect().left,
      summaryWidth: summary.getBoundingClientRect().width,
      actionColor: getComputedStyle(action).backgroundColor,
      actionHeight: action.getBoundingClientRect().height,
    };
  });
  try {
    await page.goto(origin + "/cart");
    const checkout = page.getByRole("link", { name: "Tiếp tục xác nhận đơn" });
    await checkout.waitFor();
    await page.evaluate(() => document.fonts.ready);
    const reference = await layout();
    const checkLayout = async () => {
      await page.mouse.move(0, 0);
      await page.locator("main:visible aside:visible").evaluate(async el => {
        const transitions = el.getAnimations({ subtree: true }).filter(a => a instanceof CSSTransition);
        await Promise.allSettled(transitions.map(a => a.finished));
      });
      assert.deepEqual(await layout(), reference);
    };
    await shot("cart");
    await checkout.click();
    await button("Xác nhận và giữ hàng").waitFor();
    await shot("checkout");
    await button("Xác nhận và giữ hàng").click();
    await heading("Thanh toán qua Stripe");
    assert.equal(new URL(page.url()).searchParams.get("order_code"), code);
    await checkLayout();
    await page.getByRole("timer").filter({ hasText: "Thời gian giữ hàng còn lại" }).waitFor();
    await shot("payment");
    await button("Mở trợ lý tư vấn CycleGo").click();
    await heading("Trợ lý CycleGo");
    await page.keyboard.press("Escape");
    await button("Mở trợ lý tư vấn CycleGo").waitFor();
    await button(/^Thanh toán ·/).click();
    await page.getByText(/Không thể mở Stripe/).waitFor();
    await shot("error");
    fail = false;
    await button(/^Thanh toán ·/).dblclick();
    await page.waitForURL("https://checkout.stripe.com/**");
    await page.goto(origin + "/checkout/payment?order_code=" + code + "&cancelled=1");
    await page.getByText(/Bạn đã rời trang thanh toán/).waitFor();
    await page.goto(origin + "/?payment=cancel");
    await heading("Bạn đã rời trang thanh toán");
    await checkLayout();
    await shot("cancel");
    await button("Thử thanh toán lại").click();
    await page.waitForURL("https://checkout.stripe.com/**");
    await page.goto(origin + "/checkout/result/" + code);
    await heading("Đang xác nhận thanh toán");
    await shot("waiting");
    Object.assign(order, { status: "PAID", payment_status: "PAID", reservation_status: "captured" });
    await heading("Đã thanh toán");
    await checkLayout();
    await shot("paid");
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
    await page.reload();
    await heading("Đã thanh toán");
    await page.goto(origin + "/checkout/result/" + code + "?payment=cancel");
    await heading("Đã thanh toán");
    assert.equal(await button("Thử thanh toán lại").count(), 0);
    Object.assign(order, { status: "PENDING_PAYMENT", payment_status: "FAILED", reservation_status: "held" });
    await page.goto(origin + "/checkout/result/" + code);
    await heading("Thanh toán chưa thành công");
    await shot("failed");
    await page.route("**/payments/stripe/checkout-session", route => route.fulfill({
      status: 409, json: { success: false, message: "order_hold_too_short", data: null },
    }), { times: 1 });
    await button("Thử thanh toán lại").click();
    await page.getByText(/không đủ để mở phiên Stripe mới/).waitFor();
    assert.ok(await button("Thử thanh toán lại").isVisible());
    await page.getByRole("link", { name: "Xem đơn hàng", exact: true }).click();
    await page.getByRole("link", { name: "Thử thanh toán lại" }).waitFor();
    await page.getByRole("timer").waitFor();
    await shot("order");
    await page.getByRole("link", { name: "Thử thanh toán lại" }).click();
    await heading("Thanh toán qua Stripe");
    await button(/^Thử lại ·/).click();
    await page.waitForURL("https://checkout.stripe.com/**");
    Object.assign(order, { status: "PAID", payment_status: "PAID", reservation_status: "captured" });
    await page.goto(origin + "/checkout/result?payment=success");
    await heading("Đã thanh toán");
    Object.assign(order, { status: "PENDING_PAYMENT", payment_status: "PENDING", reservation_status: "held" });
    order.payment_needs_review = true;
    await page.reload();
    await heading("Cần kiểm tra giao dịch");
    assert.equal(await button("Thử thanh toán lại").count(), 0);
    Object.assign(order, { payment_needs_review: false, expires_at: new Date(Date.now() + 3500).toISOString() });
    await page.goto(origin + "/checkout/payment?order_code=" + code);
    await page.getByRole("timer").filter({ hasText: "Sắp hết hạn giữ hàng" }).waitFor();
    await heading("Đơn hàng không thể thanh toán");
    assert.equal(await button(/^Thanh toán ·/).count(), 0);
    await page.goto(origin + "/checkout/result/" + code);
    Object.assign(order, { payment_needs_review: false, reservation_status: "expired" });
    await page.reload();
    await heading("Đã hết thời gian giữ hàng");
    assert.equal(await button("Thử thanh toán lại").count(), 0);
    await page.goto(origin + "/checkout/payment?order_code=" + code);
    await heading("Đơn hàng không thể thanh toán");
    missing = true;
    await page.reload();
    await heading("Không thể tải đơn hàng");
    await page.evaluate(() => sessionStorage.clear());
    await page.goto(origin + "/checkout/result?payment=success");
    await heading("Chưa xác định được đơn hàng");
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
  for (const width of [390, 1366]) await verify(width);
} finally {
  await browser.close();
}
