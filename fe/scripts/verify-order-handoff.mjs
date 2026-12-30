// MC11: real local auth/cart/orders, simulated Stripe and sandbox email.
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { mkdir } from "node:fs/promises"
import { createInterface } from "node:readline"
import { pathToFileURL } from "node:url"
import { resolve } from "node:path"

const { chromium } = await import(process.env.MC_PLAYWRIGHT_MODULE
  ? pathToFileURL(process.env.MC_PLAYWRIGHT_MODULE).href : "playwright")
const reader = createInterface({ input: process.stdin })
const lines = reader[Symbol.asyncIterator]()
const seed = JSON.parse((await lines.next()).value)
const origin = "http://127.0.0.1:3899"
const api = "http://127.0.0.1:8899"
const output = resolve(process.env.MC_OUTPUT)
await mkdir(output, { recursive: true })
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3899"],
  { windowsHide: true, stdio: "ignore" })
let browser, page
try {
  let ready = false
  for (let i = 0; i < 100; i++) {
    try { await fetch(origin + "/sign-in"); ready = true; break } catch { await new Promise(r => setTimeout(r, 150)) }
  }
  assert(ready && server.exitCode === null, "Next.js did not start")
  browser = await chromium.launch({ channel: "msedge", headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "vi-VN" })
  page = await context.newPage()
  page.setDefaultTimeout(15000)
  const errors = []
  page.on("pageerror", error => errors.push(error.message))
  await context.route("**/*", async route => {
    const url = new URL(route.request().url())
    if (url.hostname === "checkout.stripe.com") return route.fulfill({ body: "Local Stripe simulation" })
    if ([origin, api].includes(url.origin)) return route.continue()
    return route.abort()
  })
  const text = name => page.getByText(name, { exact: true }).first()
  const button = name => page.getByRole("button", { name, exact: true })
  async function picture(name) {
    await page.locator("[data-sonner-toast]").waitFor({ state: "detached", timeout: 10000 })
    await page.screenshot({ path: resolve(output, name + ".png"), fullPage: true, animations: "disabled" })
  }
  async function login(targetPage, email, next) {
    await targetPage.goto(origin + "/sign-in?next=" + encodeURIComponent(next))
    await targetPage.getByLabel("Email", { exact: true }).fill(email)
    await targetPage.getByLabel("Mật khẩu", { exact: true }).fill("test-password")
    await targetPage.getByRole("button", { name: "Đăng nhập", exact: true }).click()
    await targetPage.waitForURL(origin + next)
  }
  await login(page, "checkout-buyer@example.com", "/cart")
  await button("Giảm số lượng Trail X1").waitFor({ state: "visible" })
  const decreased = page.waitForResponse(r => r.url().includes("/api/v1/cart/items/") && r.request().method() === "PATCH")
  await button("Giảm số lượng Trail X1").click()
  assert.equal((await decreased).status(), 200)
  await text("1.800.000 ₫").waitFor({ state: "visible" })
  await text("1.650.000 ₫").waitFor({ state: "visible" })
  const increased = page.waitForResponse(r => r.url().includes("/api/v1/cart/items/") && r.request().method() === "PATCH")
  await button("Tăng số lượng Trail X1").click()
  assert.equal((await increased).status(), 200)
  await text("3.300.000 ₫").waitFor({ state: "visible" })
  await text("3.000.000 ₫").waitFor({ state: "visible" })
  await picture("01-cart-desktop")
  console.log("Cart quantity 2 -> 1 -> 2, subtotals and promotion totals passed")

  await page.getByRole("link", { name: "Tiếp tục xác nhận đơn" }).click()
  await button("Xác nhận và giữ hàng").waitFor({ state: "visible" })
  await text("3.060.000 ₫").waitFor({ state: "visible" })
  const created = page.waitForResponse(r => r.url() === api + "/api/v1/orders" && r.request().method() === "POST")
  await button("Xác nhận và giữ hàng").click()
  const response = await created
  assert.equal(response.status(), 200)
  const order = (await response.json()).data
  assert.equal(order.total_minor, 3060000)
  assert.equal(order.discount_minor, 300000)
  assert.equal(order.discounts[0].promotion_name, "Ưu đãi xe đạp 10%")
  await page.waitForURL(origin + "/account/orders/" + order.order_code)
  const bikeImage = page.locator('img[src="/images/cyclego/trail.webp"]').first()
  await bikeImage.waitFor({ state: "visible" })
  await page.waitForFunction(() => {
    const img = document.querySelector('img[src="/images/cyclego/trail.webp"]')
    return img && img.complete && img.naturalWidth > 0
  })
  await page.locator('img[src="/missing-bs11-image.webp"]').waitFor({ state: "detached" })
  await text("Ưu đãi xe đạp 10%").waitFor({ state: "visible" })
  await picture("02-order-desktop")
  await page.setViewportSize({ width: 390, height: 844 })
  await picture("03-order-mobile")
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  await button("Thanh toán").click()
  await page.waitForURL("https://checkout.stripe.com/**")
  console.log("MC11_SETTLE " + order.order_code)
  assert.equal((await lines.next()).value, "settled")

  await page.goto(origin + "/account/orders?order_code=" + order.order_code)
  await text("Thanh toán thành công.").waitFor({ state: "visible" })
  await page.goto(origin + "/account/orders/" + order.order_code)
  await text("Thanh toán thành công.").waitFor({ state: "visible" })
  await text("Ưu đãi xe đạp 10%").waitFor({ state: "visible" })
  await page.reload()
  await text(order.order_code).waitFor({ state: "visible" })
  await text("Ưu đãi xe đạp 10%").waitFor({ state: "visible" })
  assert.equal(await button("Thanh toán").count(), 0)
  await picture("04-paid-mobile")
  console.log("Paid order survives reload with original promotion name, amount and reference " + order.order_code)
  await page.goto(origin + "/cart")
  await page.getByRole("heading", { name: /Giỏ hàng.*trống/ }).waitFor({ state: "visible" })
  await page.goto(origin + "/account/orders")
  await page.getByRole("link").filter({ hasText: order.order_code }).waitFor({ state: "visible" })
  await picture("06-order-history-mobile")
  await page.getByRole("link").filter({ hasText: order.order_code }).click()
  await text(order.order_code).waitFor({ state: "visible" })
  console.log("Empty paid cart and order lookup from history passed")

  await page.goto(origin + "/account/orders/" + seed.plain)
  await text(seed.plain).waitFor({ state: "visible" })
  assert.equal(await text("Ưu đãi xe đạp 10%").count(), 0)
  await text("3.360.000 ₫").waitFor({ state: "visible" })
  await picture("05-no-promotion-mobile")
  console.log("Order without promotion displays saved totals")

  const other = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const anotherPage = await other.newPage()
  const denied = anotherPage.waitForResponse(r => r.url() === api + "/api/v1/orders/" + order.order_code)
  await login(anotherPage, "another-buyer@example.com", "/account/orders/" + order.order_code)
  assert.equal((await denied).status(), 404)
  await other.close()
  assert.deepEqual(errors, [])
  console.log("Other customer's request is 404, browser has no uncaught errors")
} catch (error) {
  console.error(String(error).slice(0, 650))
  if (page) console.error("Page " + new URL(page.url()).pathname + "\n" + (await page.locator("body").innerText()).slice(-1600))
  process.exitCode = 1
} finally {
  reader.close()
  process.stdin.destroy()
  if (browser) await browser.close()
  server.kill()
}
