import assert from "node:assert/strict";
import test from "node:test";
import {
  AI_MODE_META,
  formatAiMetricsEntries,
  normalizeAiUsage,
} from "./admin-ai.ts";

test("AI_MODE_META defines Vietnamese metadata for economy, balanced, and deep modes", () => {
  assert.deepEqual(Object.keys(AI_MODE_META).sort(), ["balanced", "deep", "economy"]);
  assert.equal(AI_MODE_META.economy.label, "Tiết kiệm");
  assert.equal(AI_MODE_META.balanced.label, "Cân bằng");
  assert.equal(AI_MODE_META.deep.label, "Chuyên sâu");
});

test("normalizeAiUsage handles partial, alternate-key, and empty payloads safely", () => {
  const empty = normalizeAiUsage(null);
  assert.equal(empty.total_requests, 0);
  assert.equal(empty.total_tokens, 0);
  assert.deepEqual(empty.by_model, []);
  assert.deepEqual(empty.daily, []);

  const parsed = normalizeAiUsage({
    total_requests: 42,
    prompt_tokens: 12000,
    completion_tokens: 3500,
    estimated_cost_usd: 0.145,
    by_model: [{ model: "gemini-2.5-flash", requests: 30, tokens: 10000, cost_usd: 0.05 }],
    daily: [{ date: "2026-12-30", requests: 12, tokens: 4200 }],
  });
  assert.equal(parsed.total_requests, 42);
  assert.equal(parsed.total_tokens, 15500);
  assert.equal(parsed.estimated_cost_usd, 0.145);
  assert.equal(parsed.by_model.length, 1);
  assert.equal(parsed.daily[0].date, "2026-12-30");
});

test("formatAiMetricsEntries translates known keys and formats numbers cleanly", () => {
  const entries = formatAiMetricsEntries({
    model: "gemini-2.5-flash",
    latency_ms: 842.4,
    total_tokens: 1250,
    mode: "balanced",
    ignored: null,
  });
  assert.deepEqual(entries, [
    { key: "model", label: "Mô hình", value: "gemini-2.5-flash" },
    { key: "latency_ms", label: "Độ trễ", value: "842 ms" },
    { key: "total_tokens", label: "Tổng token", value: "1.250" },
    { key: "mode", label: "Chế độ", value: "Cân bằng" },
  ]);
});
