export type AdminAiMode = "economy" | "balanced" | "deep";

export type AdminAiSettings = {
  chat_model: string;
  analysis_model: string;
  mode: AdminAiMode;
};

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

export type AdminAiUsageModelRow = {
  model: string;
  requests: number;
  tokens: number;
  cost_usd?: number | null;
};

export type AdminAiUsageDailyRow = {
  date: string;
  requests: number;
  tokens: number;
};

export type AdminAiUsageNormalized = {
  total_requests: number;
  total_tokens: number;
  prompt_tokens: number;
  completion_tokens: number;
  estimated_cost_usd: number | null;
  by_model: AdminAiUsageModelRow[];
  daily: AdminAiUsageDailyRow[];
};

export const AI_MODE_META: Record<
  AdminAiMode,
  { label: string; badge: string; description: string }
> = {
  economy: {
    label: "Tiết kiệm",
    badge: "Nhanh · Tối ưu chi phí",
    description: "Phù hợp câu hỏi tra cứu ngắn, tồn kho nhanh và trả lời tức thì với lượng token tối thiểu.",
  },
  balanced: {
    label: "Cân bằng",
    badge: "Khuyên dùng",
    description: "Cân bằng độ chính xác, ngữ cảnh RAG và tốc độ phản hồi cho vận hành hằng ngày.",
  },
  deep: {
    label: "Chuyên sâu",
    badge: "Phân tích nâng cao",
    description: "Dùng mô hình phân tích sâu hơn cho tổng hợp doanh thu, xu hướng đơn hàng và tư vấn chiến lược.",
  },
};

export const ADMIN_AI_SUGGESTIONS: string[] = [
  "Tóm tắt doanh thu và tình hình đơn hàng 30 ngày gần đây",
  "Những mã SKU nào đang sắp hết hàng cần ưu tiên nhập thêm?",
  "Top sản phẩm bán chạy nhất tháng này là gì?",
  "Đề xuất chương trình khuyến mãi cho nhóm sản phẩm tồn kho cao",
];

function safeNumber(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Normalizes flexible GET /admin/ai/usage payloads into a stable view model.
 */
export function normalizeAiUsage(raw: unknown): AdminAiUsageNormalized {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const promptTokens = safeNumber(obj.prompt_tokens ?? obj.input_tokens);
  const completionTokens = safeNumber(obj.completion_tokens ?? obj.output_tokens);
  const totalTokens = safeNumber(obj.total_tokens, promptTokens + completionTokens);
  const totalRequests = safeNumber(obj.total_requests ?? obj.requests ?? obj.call_count);

  const rawCost = obj.estimated_cost_usd ?? obj.total_cost_usd ?? obj.cost_usd;
  const estimatedCost =
    rawCost !== undefined && rawCost !== null && Number.isFinite(Number(rawCost))
      ? Number(rawCost)
      : null;

  const byModelRaw = Array.isArray(obj.by_model)
    ? obj.by_model
    : Array.isArray(obj.models)
      ? obj.models
      : [];

  const by_model: AdminAiUsageModelRow[] = byModelRaw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      model: String(item.model ?? item.name ?? "Không rõ"),
      requests: safeNumber(item.requests ?? item.calls ?? item.count),
      tokens: safeNumber(item.tokens ?? item.total_tokens),
      cost_usd:
        item.cost_usd !== undefined && item.cost_usd !== null && Number.isFinite(Number(item.cost_usd))
          ? Number(item.cost_usd)
          : null,
    }));

  const dailyRaw = Array.isArray(obj.daily)
    ? obj.daily
    : Array.isArray(obj.series)
      ? obj.series
      : Array.isArray(obj.by_day)
        ? obj.by_day
        : [];

  const daily: AdminAiUsageDailyRow[] = dailyRaw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      date: String(item.date ?? item.day ?? ""),
      requests: safeNumber(item.requests ?? item.calls ?? item.count),
      tokens: safeNumber(item.tokens ?? item.total_tokens),
    }))
    .filter((row) => Boolean(row.date));

  return {
    total_requests: totalRequests,
    total_tokens: totalTokens,
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    estimated_cost_usd: estimatedCost,
    by_model,
    daily,
  };
}

const METRIC_LABELS: Record<string, string> = {
  model: "Mô hình",
  latency_ms: "Độ trễ",
  prompt_tokens: "Token đầu vào",
  completion_tokens: "Token đầu ra",
  total_tokens: "Tổng token",
  tokens: "Tổng token",
  mode: "Chế độ",
  sources_count: "Nguồn trích dẫn",
  revenue_minor: "Doanh thu",
  paid_orders: "Đơn đã thanh toán",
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
      if (key === "latency_ms") formatted = `${numFmt.format(Math.round(raw))} ms`;
      else if (key.endsWith("_minor")) formatted = `${numFmt.format(raw)} ₫`;
      else formatted = numFmt.format(raw);
    } else if (typeof raw === "boolean") {
      formatted = raw ? "Có" : "Không";
    } else if (typeof raw === "string") {
      if (key === "mode" && raw in AI_MODE_META) {
        formatted = AI_MODE_META[raw as AdminAiMode].label;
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
