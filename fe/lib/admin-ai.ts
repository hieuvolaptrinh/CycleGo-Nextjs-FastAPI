export type AdminAiMode = "economy" | "balanced" | "deep";

export type AdminAiSettings = {
  chat_model: string;
  analysis_model: string;
  mode: AdminAiMode;
};

export type AdminAiSettingsPatch = Partial<AdminAiSettings>;

export type AdminAiModelsResponse = {
  models: string[];
};

export type AdminAiSource = {
  document_id?: number;
  title: string;
  chunk_index?: number;
  content: string;
  similarity?: number;
};

export type AdminAiProduct = {
  variant_id: number;
  name: string;
  slug: string;
  sku: string;
  size: string | null;
  color: string | null;
  options?: Record<string, string> | null;
  color_hex?: string | null;
  unit_price_minor: number;
  available_quantity: number;
  image_url: string | null;
};

export type AdminAiChatResponse = {
  answer: string;
  sources: AdminAiSource[];
  products: AdminAiProduct[];
  metrics?: Record<string, unknown> | null;
};

export type AdminAiProviderTestResponse = {
  model: string;
  answer: string;
};

/**
 * Actual cg-ai08 GET /admin/rag/history event entry (`AIEvent`).
 */
export type AdminAiEvent = {
  id: number;
  action: string;
  topic: string;
  chunks: number;
  skus: number;
  provider_calls: number;
  cache_hit: boolean;
  elapsed_ms: number;
  created_at: string;
};

/**
 * Normalized view model for GET /admin/ai/usage (`{ requests, provider_calls, elapsed_ms }`)
 * enriched with optional GET /admin/rag/history events.
 */
export type AdminAiUsageNormalized = {
  requests: number;
  provider_calls: number;
  elapsed_ms: number;
  avg_elapsed_ms: number;
  cache_hit_rate: number | null;
  by_action: Array<{ action: string; label: string; count: number }>;
  by_topic: Array<{ topic: string; label: string; count: number }>;
  daily: Array<{ date: string; requests: number; provider_calls: number }>;
};

export type RagReindexResult = {
  version: number;
  processed: number;
  ready: boolean;
};

export type RagSwitchResult = {
  active_version: number;
};

export type RagSearchResult = {
  topic: string;
  sources: AdminAiSource[];
};

export const AI_MODE_META: Record<
  AdminAiMode,
  { label: string; badge: string; description: string }
> = {
  economy: {
    label: "Tiết kiệm",
    badge: "2 đoạn · 3 SKU",
    description: "Ngân sách gọn nhẹ, tối ưu tốc độ phản hồi và giảm số lần gọi mô hình.",
  },
  balanced: {
    label: "Cân bằng",
    badge: "3 đoạn · 6 SKU · Khuyên dùng",
    description: "Cân bằng độ chính xác RAG và độ trễ cho vận hành quản trị hằng ngày.",
  },
  deep: {
    label: "Chuyên sâu",
    badge: "6 đoạn · 12 SKU",
    description: "Mở rộng ngữ cảnh tài liệu và SKU cho phân tích chuyên sâu và đối chiếu chi tiết.",
  },
};

export const ADMIN_AI_SUGGESTIONS: string[] = [
  "Tình hình doanh thu 30 ngày gần nhất so với kỳ trước như thế nào?",
  "Đề xuất các mã SKU cần nhập hàng gấp cho 14 ngày tới",
  "Top sản phẩm và SKU bán chạy nhất 30 ngày qua",
  "Chính sách bảo hành và chọn size xe đạp địa hình của CycleGo",
];

const ACTION_LABELS: Record<string, string> = {
  chat: "Hội thoại AI",
  sync: "Đồng bộ sản phẩm",
  reindex: "Xây lại chỉ mục",
  switch: "Kích hoạt chỉ mục",
  rollback: "Khôi phục chỉ mục",
};

const TOPIC_LABELS: Record<string, string> = {
  general: "Chung",
  catalog: "Danh mục sản phẩm",
  policy: "Chính sách",
  sales: "Doanh thu",
  ranking: "Xếp hạng bán chạy",
  restock: "Đề xuất nhập kho",
  price: "Giá bán",
  stock: "Tồn kho",
  order: "Đơn hàng",
  vip: "Hạng VIP",
};

export function aiActionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action;
}

export function aiTopicLabel(topic: string): string {
  return TOPIC_LABELS[topic] ?? topic;
}

function safeNumber(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Normalizes actual cg-ai08 GET /admin/ai/usage (`{ requests, provider_calls, elapsed_ms }`)
 * and optional GET /admin/rag/history events into dashboard charts and KPIs.
 */
export function normalizeAiUsage(
  raw: unknown,
  events: readonly AdminAiEvent[] = [],
): AdminAiUsageNormalized {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const requests = safeNumber(obj.requests ?? obj.total_requests);
  const providerCalls = safeNumber(obj.provider_calls);
  const elapsedMs = safeNumber(obj.elapsed_ms);
  const avgElapsedMs = requests > 0 ? Math.round(elapsedMs / requests) : 0;

  const actionCounts = new Map<string, number>();
  const topicCounts = new Map<string, number>();
  const dailyMap = new Map<string, { requests: number; provider_calls: number }>();
  let chatEvents = 0;
  let cacheHits = 0;

  for (const ev of events) {
    actionCounts.set(ev.action, (actionCounts.get(ev.action) ?? 0) + 1);
    if (ev.action === "chat") {
      chatEvents += 1;
      if (ev.cache_hit) cacheHits += 1;
      if (ev.topic) {
        topicCounts.set(ev.topic, (topicCounts.get(ev.topic) ?? 0) + 1);
      }
      const dateKey = (ev.created_at || "").slice(0, 10);
      if (dateKey) {
        const cur = dailyMap.get(dateKey) ?? { requests: 0, provider_calls: 0 };
        cur.requests += 1;
        cur.provider_calls += safeNumber(ev.provider_calls);
        dailyMap.set(dateKey, cur);
      }
    }
  }

  return {
    requests,
    provider_calls: providerCalls,
    elapsed_ms: elapsedMs,
    avg_elapsed_ms: avgElapsedMs,
    cache_hit_rate: chatEvents > 0 ? Math.round((cacheHits / chatEvents) * 100) : null,
    by_action: [...actionCounts.entries()]
      .map(([action, count]) => ({ action, label: aiActionLabel(action), count }))
      .sort((a, b) => b.count - a.count),
    by_topic: [...topicCounts.entries()]
      .map(([topic, count]) => ({ topic, label: aiTopicLabel(topic), count }))
      .sort((a, b) => b.count - a.count),
    daily: [...dailyMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, row]) => ({ date, ...row })),
  };
}

const METRIC_LABELS: Record<string, string> = {
  topic: "Chủ đề",
  chunks: "Đoạn trích dẫn",
  skus: "SKU liên quan",
  provider_calls: "Lượt gọi AI",
  cache_hit: "Dùng bộ đệm",
  elapsed_ms: "Thời gian xử lý",
  latency_ms: "Độ trễ",
  model: "Mô hình",
  mode: "Chế độ",
};

export function formatAiMetricsEntries(
  metrics: Record<string, unknown> | null | undefined,
): Array<{ key: string; label: string; value: string }> {
  if (!metrics || typeof metrics !== "object") return [];
  const numFmt = new Intl.NumberFormat("vi-VN");
  const out: Array<{ key: string; label: string; value: string }> = [];

  for (const [key, raw] of Object.entries(metrics)) {
    if (raw === null || raw === undefined) continue;
    const label = METRIC_LABELS[key] ?? key;
    let formatted: string;
    if (typeof raw === "number") {
      if (key === "elapsed_ms" || key === "latency_ms") {
        formatted = `${numFmt.format(Math.round(raw))} ms`;
      } else if (key.endsWith("_minor")) {
        formatted = `${numFmt.format(raw)} ₫`;
      } else {
        formatted = numFmt.format(raw);
      }
    } else if (typeof raw === "boolean") {
      formatted = raw ? "Có" : "Không";
    } else if (typeof raw === "string") {
      if (key === "mode" && raw in AI_MODE_META) {
        formatted = AI_MODE_META[raw as AdminAiMode].label;
      } else if (key === "topic") {
        formatted = aiTopicLabel(raw);
      } else {
        formatted = raw;
      }
    } else {
      formatted = JSON.stringify(raw);
    }
    out.push({ key, label, value: formatted });
  }
  return out;
}
