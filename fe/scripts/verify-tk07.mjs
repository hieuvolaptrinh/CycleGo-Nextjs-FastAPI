// Local TK07 acceptance checks. Requires Playwright and Microsoft Edge.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { completeTestSignup } from "./verify-signup.mjs";

const { chromium } = await import(process.env.TK07_PLAYWRIGHT_MODULE
  ? pathToFileURL(process.env.TK07_PLAYWRIGHT_MODULE).href : "playwright");
const origin = process.env.TK07_FRONTEND_URL || "http://localhost:3333";
const api = process.env.TK07_API_URL || "http://127.0.0.1:8888/api/v1";
for (const url of [origin, api]) {
  assert.ok(["localhost", "127.0.0.1"].includes(new URL(url).hostname), "Use local test services only");
}
const output = resolve(process.env.TK07_OUTPUT || "../docs/evidence/tk07");
await mkdir(output, { recursive: true });
const checks = [];
const browserErrors = [];
const apiChecks = [];
const browser = await chromium.launch({ channel: "msedge", headless: true });
const context = await browser.newContext({ viewport: { width: 1366, height: 1000 } });
const page = await context.newPage();
page.on("pageerror", (error) => browserErrors.push(error.message));
let patchRequests = 0;
page.on("request", (request) => {
  if (request.method() === "PATCH" && new URL(request.url()).pathname === "/api/v1/user/me") ++patchRequests;
});
const name = () => page.getByLabel("Full name", { exact: true });
const phone = () => page.getByLabel("Phone number", { exact: true });
const save = () => page.getByRole("button", { name: "Save changes", exact: true });
const visible = (locator) => locator.waitFor({ state: "visible", timeout: 20000 });
const screenshot = (file) => page.screenshot({ path: resolve(output, file), fullPage: true });
async function check(label, action) {
  await action();
  checks.push(label);
  console.log(`PASS: ${label}`);
}

try {
  const email = `tk07-${Date.now()}@example.com`;
  const password = randomUUID();
  const registered = await context.request.post(`${api}/auth/sign-up`, {
    form: { full_name: "Nguyen An", email, password, phone_number: "0901234567" },
  });
  assert.equal(registered.status(), 201);
  const account = await completeTestSignup(context.request, api, (await registered.json()).data);
  const headers = { Authorization: `Bearer ${account.access_token}` };
  async function persisted() {
    const result = await context.request.get(`${api}/user/me`, { headers });
    assert.equal(result.status(), 200);
    return (await result.json()).data;
  }
  await check("Guest cannot edit a profile", async () => {
    await page.goto(`${origin}/account`);
    await visible(page.getByRole("heading", { name: "Your account", exact: true }));
    assert.equal(await name().count(), 0);
  });
  await check("Sign-in loads the current profile from the API", async () => {
    await page.goto(`${origin}/sign-in?next=/account`);
    await page.locator('input[name="email"]:visible').fill(email);
    await page.locator('input[name="password"]:visible').fill(password);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await visible(name());
    assert.equal(await name().inputValue(), "Nguyen An");
    assert.equal(await phone().inputValue(), "0901234567");
    await screenshot("profile-before.png");
  });
  await check("Blank names and invalid emails show field errors without a request", async () => {
    const before = patchRequests;
    await name().fill("   ");
    await save().click();
    await visible(page.locator("#name-error"));
    assert.equal(await name().getAttribute("aria-invalid"), "true");
    await name().fill("Nguyen An");
    await page.getByLabel("Email address", { exact: true }).fill("invalid-email");
    await save().click();
    await visible(page.locator("#email-error"));
    assert.equal(patchRequests, before);
    await page.getByLabel("Email address", { exact: true }).fill(email);
  });
  await check("Invalid phones show inline errors and never reach the API", async () => {
    const before = patchRequests;
    for (const value of ["", "invalid-phone", "1234567", "1234567890123456", "........", "12......", "09+01234567", "٠١٢٣٤٥٦٧٨٩"]) {
      await phone().fill(value);
      await save().click();
      await visible(page.locator("#phone-error"));
      assert.equal(await phone().getAttribute("aria-invalid"), "true");
      assert.equal(await page.getByRole("form", { name: "Profile", exact: true }).getByRole("alert").innerText(), "Please check the highlighted fields.");
    }
    assert.equal(patchRequests, before);
    await screenshot("profile-invalid-phone.png");
    const saved = await persisted();
    assert.equal(saved.phone_number, "0901234567");
    await phone().fill("0912345678");
    assert.equal(await page.locator("#phone-error").count(), 0);
  });
  await check("Backend returns 422 field errors and rejects the entire invalid update", async () => {
    const result = await context.request.patch(`${api}/user/me`, {
      headers, data: { full_name: "Must not be saved", phone_number: "12......" },
    });
    assert.equal(result.status(), 422);
    const body = await result.json();
    assert.ok(body.errors.some(error => error.field === "phone_number"));
    const saved = await persisted();
    assert.equal(saved.full_name, "Nguyen An");
    assert.equal(saved.phone_number, "0901234567");
    apiChecks.push({ method: "PATCH", path: "/api/v1/user/me", status: 422, response: body });
  });
  await check("UI displays field details returned by a 422 response", async () => {
    await page.route("**/api/v1/user/me", route => route.fulfill({ status: 422,
      json: { success: false, message: "Invalid request data", data: null,
        errors: [{ field: "phone_number", message: "Value error, Enter a valid phone number with 8 to 15 digits" }] } }), { times: 1 });
    await save().click();
    await visible(page.locator("#phone-error"));
    assert.equal(await page.locator("#phone-error").innerText(), "Enter a valid phone number with 8 to 15 digits");
    assert.equal(await page.getByRole("form", { name: "Profile", exact: true }).getByRole("alert").innerText(), "Invalid request data");
    assert.equal(await save().isEnabled(), true);
  });
  await check("Failed API save preserves the draft and allows retry", async () => {
    await page.route("**/api/v1/user/me", route => route.fulfill({ status: 503,
      json: { success: false, message: "Service temporarily unavailable. Please try again.", data: null, errors: null } }), { times: 1 });
    await name().fill("Nguyen An Updated");
    await save().click();
    await visible(page.getByRole("form", { name: "Profile", exact: true }).getByRole("alert"));
    assert.equal(await page.getByRole("form", { name: "Profile", exact: true }).getByRole("alert").innerText(), "Service temporarily unavailable. Please try again.");
    assert.equal(await name().inputValue(), "Nguyen An Updated");
    assert.equal(await phone().inputValue(), "0912345678");
    assert.equal(await save().isEnabled(), true);
    assert.equal((await persisted()).full_name, "Nguyen An");
    await screenshot("profile-save-error.png");
  });
  await check("Network failure unlocks the form and does not report success", async () => {
    await page.route("**/api/v1/user/me", route => route.abort("failed"), { times: 1 });
    await save().click();
    await visible(page.getByRole("form", { name: "Profile", exact: true }).getByRole("alert"));
    assert.equal(await save().isEnabled(), true);
    assert.equal(await name().inputValue(), "Nguyen An Updated");
    assert.equal(await page.getByText("Profile saved.", { exact: true }).count(), 0);
  });
  await check("Saving locks fields and prevents duplicate submissions", async () => {
    let release;
    let reached;
    const received = new Promise(resolve => { reached = resolve; });
    const gate = new Promise(resolve => { release = resolve; });
    await page.route("**/api/v1/user/me", async route => { reached(); await gate; await route.continue(); }, { times: 1 });
    const before = patchRequests;
    await name().fill("  Nguyễn An Updated  ");
    await phone().fill("  +84 (91) 234-56.78  ");
    try {
      await save().click();
      const saving = page.getByRole("button", { name: "Saving…", exact: true });
      await visible(saving);
      await received;
      assert.equal(await saving.isDisabled(), true);
      assert.equal(await name().isDisabled(), true);
      assert.equal(await phone().isDisabled(), true);
      assert.equal(await page.locator("form[aria-busy=true]").count(), 1);
      await page.getByRole("form", { name: "Profile", exact: true }).evaluate(form => { form.requestSubmit(); form.requestSubmit(); });
      assert.equal(patchRequests, before + 1);
      await screenshot("profile-saving.png");
    } finally { release(); }
    await visible(page.getByText("Profile saved.", { exact: true }));
    assert.equal(await save().isEnabled(), true);
    assert.equal(await name().inputValue(), "Nguyễn An Updated");
    assert.equal(await phone().inputValue(), "+84 (91) 234-56.78");
    assert.equal(patchRequests, before + 1);
    await screenshot("profile-after-save.png");
  });
  await check("Fresh reload displays the saved name and phone from PostgreSQL", async () => {
    const saved = await persisted();
    assert.equal(saved.full_name, "Nguyễn An Updated");
    assert.equal(saved.phone_number, "+84 (91) 234-56.78");
    apiChecks.push({ method: "GET", path: "/api/v1/user/me", status: 200,
      profile: { full_name: saved.full_name, phone_number: saved.phone_number } });
    await page.reload();
    await visible(name());
    assert.equal(await name().inputValue(), saved.full_name);
    assert.equal(await phone().inputValue(), saved.phone_number);
    assert.equal(await page.getByText("Profile saved.", { exact: true }).count(), 0);
    await screenshot("profile-after-reload.png");
  });
  await check("Profile fits a 390px mobile viewport", async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await screenshot("profile-mobile.png");
  });
  assert.deepEqual(browserErrors, []);
  await writeFile(resolve(output, "ui-checks.json"), JSON.stringify({ checks, browserErrors,
    note: "Real local FastAPI/PostgreSQL for sign-in, profile reads and successful saves. 422 UI mapping, 503, network failure and request delay are injected only for failure/pending states. Fake account data; no credentials stored." }, null, 2));
  await writeFile(resolve(output, "api-responses.json"), JSON.stringify(apiChecks, null, 2));
} finally {
  await browser.close();
}
