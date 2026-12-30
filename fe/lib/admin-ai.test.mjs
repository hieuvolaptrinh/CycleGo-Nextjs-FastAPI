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

test("normalizeAiUsage aligns with cg-ai08 usage and history schemas", () => {
  const empty = normalizeAiUsage(null);
  assert.equal(empty.requests, 0);
  assert.equal(empty.provider_calls, 0);
  assert.equal(empty.elapsed_ms, 0);
  assert.equal(empty.cache_hit_rate, null);

  const parsed = normalizeAiUsage(
    { requests: 4, provider_calls: 6, elapsed_ms: 3200 },
    [
      {
        id: 1,
        action: "chat",
        topic: "sales",
        chunks: 0,
        skus: 0,
        provider_calls: 0,
        cache_hit: false,
        elapsed_ms: 100,
        created_at: "2026-12-30T10:00:00Z",
      },
      {
        id: 2,
        action: "chat",
        topic: "catalog",
        chunks: 3,
        skus: 2,
        provider_calls: 2,
        cache_hit: true,
        elapsed_ms: 900,
        created_at: "2026-12-30T11:00:00Z",
      },
      {
        id: 3,
        action: "reindex",
        topic: "2",
        chunks: 0,
        skus: 0,
        provider_calls: 0,
        cache_hit: false,
        elapsed_ms: 0,
        created_at: "2026-12-30T12:00:00Z",
      },
    ],
  );
  assert.equal(parsed.requests, 4);
  assert.equal(parsed.provider_calls, 6);
  assert.equal(parsed.avg_elapsed_ms, 800);
  assert.equal(parsed.cache_hit_rate, 50);
  assert.equal(parsed.daily.length, 1);
  assert.equal(parsed.daily[0].requests, 2);
  assert.equal(parsed.by_topic.length, 2);
});

test("formatAiMetricsEntries localizes actual cg-ai08 ChatResponse.metrics keys", () => {
  const entries = formatAiMetricsEntries({
    topic: "catalog",
    chunks: 3,
    skus: 2,
    provider_calls: 2,
    cache_hit: false,
    elapsed_ms: 842,
  });
  assert.deepEqual(entries, [
    { key: "topic", label: "Chủ đề", value: "Danh mục sản phẩm" },
    { key: "chunks", label: "Đoạn trích dẫn", value: "3" },
    { key: "skus", label: "SKU liên quan", value: "2" },
    { key: "provider_calls", label: "Lượt gọi AI", value: "2" },
    { key: "cache_hit", label: "Dùng bộ đệm", value: "Không" },
    { key: "elapsed_ms", label: "Thời gian xử lý", value: "842 ms" },
  ]);
});
