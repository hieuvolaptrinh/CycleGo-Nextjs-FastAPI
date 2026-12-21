// Run against local development services. Requires Playwright + installed Edge.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { completeTestSignup } from "./verify-signup.mjs";

const { chromium } = await import(process.env.TK06_PLAYWRIGHT_MODULE
  ? pathToFileURL(process.env.TK06_PLAYWRIGHT_MODULE).href : "playwright");
const origin = process.env.TK06_FRONTEND_URL || "http://localhost:3333";
const api = process.env.TK06_API_URL || "http://127.0.0.1:8888/api/v1";
for (const url of [origin, api]) {
  assert.ok(["localhost", "127.0.0.1"].includes(new URL(url).hostname), "Use local test services only");
}
const output = resolve(process.env.TK06_OUTPUT || "../docs/evidence/tk06");
await mkdir(output, { recursive: true });
const checks = [];
const browser = await chromium.launch({ channel: "msedge", headless: true });
const context = await browser.newContext({ viewport: { width: 1366, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const password = randomUUID();
const run = Date.now();

async function check(name, action) {
  await action();
  checks.push(name);
  console.log(`PASS: ${name}`);
}
async function visible(locator) { await locator.waitFor({ state: "visible", timeout: 20000 }); }
async function account(name, suffix, phone) {
  const email = `tk06-${run}-${suffix}@example.com`;
  const response = await context.request.post(`${api}/auth/sign-up`, {
    form: { full_name: name, email, password, phone_number: phone },
  });
  assert.equal(response.status(), 201);
  await completeTestSignup(context.request, api, (await response.json()).data);
  return { email, name, phone };
}
async function login(user) {
  await page.goto(`${origin}/sign-in?next=/account`);
  await page.locator('input[name="email"]:visible').fill(user.email);
  await page.locator('input[name="password"]:visible').fill(password);
  const button = page.getByRole("button", { name: "Đăng nhập", exact: true });
  await button.waitFor({ state: "visible" });
  await button.click();
  await visible(page.getByRole("heading", { name: "Profile", exact: true }));
  assert.equal(await page.getByLabel("Full name", { exact: true }).inputValue(), user.name);
}
async function screenshot(name) { await page.screenshot({ path: resolve(output, name), fullPage: true }); }

try {
  const an = await account("Nguyen An", "an", "0901234567");
  const binh = await account("Tran Binh", "binh", "0909999999");
  await check("Guest cannot open account forms", async () => {
    await page.goto(`${origin}/account`);
    await visible(page.getByRole("heading", { name: "Your account", exact: true }));
  });
  await check("Profile is fetched after sign-in", () => login(an));
  await check("Failed profile save reports an error and preserves server data", async () => {
    await page.route("**/api/v1/user/me", route => route.request().method() === "PATCH"
      ? route.fulfill({ status: 503, json: { success: false, message: "Test service unavailable", data: null, errors: null } })
      : route.continue());
    await page.getByLabel("Full name", { exact: true }).fill("Unsaved name");
    await page.getByRole("button", { name: "Save changes", exact: true }).click();
    await visible(page.getByText("Test service unavailable", { exact: true }));
    await page.unroute("**/api/v1/user/me");
    await page.reload();
    await visible(page.getByLabel("Full name", { exact: true }));
    assert.equal(await page.getByLabel("Full name", { exact: true }).inputValue(), an.name);
  });
  await check("Profile rejects an invalid phone in the browser", async () => {
    const phone = page.getByLabel("Phone number", { exact: true });
    await phone.fill("invalid-phone");
    assert.equal(await phone.evaluate(input => input.validity.patternMismatch), true);
    await phone.fill(an.phone);
  });
  await check("Profile saves and survives reload", async () => {
    an.name = "Nguyen An Updated"; an.phone = "0912345678";
    await page.getByLabel("Full name", { exact: true }).fill(an.name);
    await page.getByLabel("Phone number", { exact: true }).fill(an.phone);
    await page.getByRole("button", { name: "Save changes", exact: true }).click();
    await visible(page.getByText("Profile saved.", { exact: true }));
    await page.reload();
    await visible(page.getByLabel("Full name", { exact: true }));
    assert.equal(await page.getByLabel("Full name", { exact: true }).inputValue(), an.name);
    assert.equal(await page.getByLabel("Phone number", { exact: true }).inputValue(), an.phone);
    await screenshot("profile-prefilled.png");
  });
  await check("Address editor prefills contact details and rejects missing address", async () => {
    await page.goto(`${origin}/account/addresses`);
    await page.getByRole("button", { name: "Add address", exact: true }).click();
    assert.equal(await page.getByLabel("Recipient name", { exact: true }).inputValue(), an.name);
    assert.equal(await page.getByLabel("Phone number", { exact: true }).inputValue(), an.phone);
    await page.getByRole("button", { name: "Save address", exact: true }).click();
    assert.equal(await page.locator('input[name="label"]').evaluate(input => input.validity.valueMissing), true);
  });
  await check("Address saves through API and survives reload", async () => {
    await page.getByLabel("Address label", { exact: true }).fill("Home");
    await page.getByLabel("Street address", { exact: true }).fill("12 Nguyen Van Bao");
    await page.getByLabel("City", { exact: true }).fill("Ho Chi Minh City");
    await page.getByLabel("Postal code (optional)", { exact: true }).fill("70000");
    await page.getByRole("button", { name: "Save address", exact: true }).click();
    await visible(page.getByText("Address saved.", { exact: true }));
    await page.reload();
    await visible(page.getByText("12 Nguyen Van Bao", { exact: true }));
    await page.getByRole("button", { name: "Edit Home", exact: true }).click();
    assert.equal(await page.getByLabel("Street address", { exact: true }).inputValue(), "12 Nguyen Van Bao");
    await screenshot("address-form-prefilled.png");
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
  });
  // Checkout still uses the existing demo cart. Seed only that cart to reach shipping;
  // all profile and address values above and below come from the real API.
  await page.evaluate(() => {
    const key = "cyclego.shop.v1";
    const stored = JSON.parse(localStorage.getItem(key) || "{}");
    localStorage.setItem(key, JSON.stringify({ ...stored, cart: { "ridge-m-pine": 1 } }));
  });
  await check("Checkout selects the authenticated user's saved address", async () => {
    await page.goto(`${origin}/checkout`);
    await visible(page.getByRole("heading", { name: "Shipping address", exact: true }));
    await visible(page.getByText("12 Nguyen Van Bao", { exact: true }));
    assert.ok((await page.locator("body").innerText()).includes(an.phone));
    assert.equal(await page.getByRole("radio").first().isChecked(), true);
    await screenshot("checkout-prefilled.png");
    await page.setViewportSize({ width: 390, height: 844 });
    await screenshot("checkout-mobile.png");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.setViewportSize({ width: 1366, height: 1000 });
  });
  await check("New checkout address prefills the authenticated profile", async () => {
    await page.getByRole("radio", { name: /Enter a new address/ }).check();
    assert.equal(await page.locator("#checkout-name").inputValue(), an.name);
    assert.equal(await page.locator("#checkout-phone").inputValue(), an.phone);
  });
  await check("Account data failure has a retry action", async () => {
    await page.route("**/api/v1/user/me/addresses", route => route.fulfill({ status: 503,
      json: { success: false, message: "Test account unavailable", data: null, errors: null } }));
    await page.reload();
    await visible(page.getByText("Test account unavailable", { exact: true }));
    await page.unroute("**/api/v1/user/me/addresses");
    await page.getByRole("button", { name: "Try again", exact: true }).click();
    await visible(page.getByText("12 Nguyen Van Bao", { exact: true }));
  });
  await check("Sign-out clears account data in another tab", async () => {
    const other = await context.newPage();
    await other.goto(`${origin}/account/addresses`);
    await visible(other.getByText("12 Nguyen Van Bao", { exact: true }));
    await page.goto(`${origin}/account`);
    await page.getByRole("button", { name: /Sign out/ }).click();
    await visible(other.getByRole("heading", { name: "Your account", exact: true }));
    await other.close();
  });
  await check("Second account cannot see the first profile or address", async () => {
    await login(binh);
    await page.goto(`${origin}/account/addresses`);
    await visible(page.getByRole("heading", { name: "No saved addresses", exact: true }));
    assert.equal((await page.locator("body").innerText()).includes("12 Nguyen Van Bao"), false);
    await page.goto(`${origin}/checkout`);
    await visible(page.getByRole("heading", { name: "Shipping address", exact: true }));
    assert.equal(await page.locator("#checkout-name").inputValue(), binh.name);
    assert.equal(await page.locator("#checkout-phone").inputValue(), binh.phone);
    assert.equal(await page.locator("#checkout-line1").inputValue(), "");
    await screenshot("checkout-second-account.png");
  });
  assert.deepEqual(errors, []);
  await writeFile(resolve(output, "ui-checks.json"), JSON.stringify({ checks, browserErrors: errors,
    note: "Real local account/address API; existing demo cart seeded only to reach checkout shipping." }, null, 2));
} finally {
  await browser.close();
}
