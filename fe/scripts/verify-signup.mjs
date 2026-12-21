// Complete real OTP verification when local acceptance scripts create test accounts.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

export async function completeTestSignup(request, api, delivery) {
  assert.ok(["localhost", "127.0.0.1"].includes(new URL(api).hostname), "Use local test services only");
  assert.equal(typeof delivery.email, "string", "Signup must return email verification metadata");
  let code;
  if (process.env.CYCLEGO_TEST_OUTBOX) {
    const records = (await readFile(process.env.CYCLEGO_TEST_OUTBOX, "utf8"))
      .split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line));
    code = records.findLast((entry) => entry.email === delivery.email && entry.purpose === "verify_email")?.code;
  } else {
    assert.ok(stdin.isTTY, "Enter the Mailtrap OTP interactively, or set CYCLEGO_TEST_OUTBOX to the mocked SMTP JSONL outbox");
    const prompt = createInterface({ input: stdin, output: stdout });
    try { code = (await prompt.question(`Mailtrap verification code for ${delivery.email}: `)).trim(); }
    finally { prompt.close(); }
  }
  assert.match(String(code ?? ""), /^[0-9]{6}$/, "A six-digit verification code is required");
  const response = await request.post(`${api}/auth/verify-email`, { data: { email: delivery.email, code } });
  assert.equal(response.status(), 200, "Test account email verification failed");
  return (await response.json()).data;
}
