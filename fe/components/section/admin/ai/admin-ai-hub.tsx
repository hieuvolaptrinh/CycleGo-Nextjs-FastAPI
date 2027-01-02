"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  BookOpenText,
  Bot,
  CheckCircle2,
  Clock,
  Cpu,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { StoreButton, StoreField, StoreSkeleton, storeInputClasses } from "@/components/storefront";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ADMIN_AI_SUGGESTIONS,
  AI_MODE_META,
  aiActionLabel,
  aiTopicLabel,
  formatAiMetricsEntries,
  normalizeAiUsage,
  type AdminAiChatResponse,
  type AdminAiEvent,
  type AdminAiMode,
  type AdminAiProviderTestResponse,
  type AdminAiSettings,
  type AdminAiSettingsPatch,
  type AdminAiUsageNormalized,
} from "@/lib/admin-ai";
import { ApiRequestError } from "@/lib/api";
import {
  askAdminAiChat,
  getAdminAiSettings,
  getAdminAiUsage,
  getAdminRagHistory,
  listAdminAiModels,
  testAdminAiProvider,
  updateAdminAiSettings,
} from "@/lib/api/admin-ai";
import { Price } from "@/components/storefront/price";
import { chatHistory } from "@/lib/chat-history";
import { cn } from "@/lib/utils";
import { formatVariantOptionsLabel } from "@/lib/variant-options";
import { AdminAnswer } from "../layout/admin-answer";
import { AdminHeading, AdminKpiCard } from "../layout/admin-heading";

type ChatTurn = {
  id: string;
  question: string;
  modelUsed?: string;
  response?: AdminAiChatResponse;
  error?: string;
};

const numberFormat = new Intl.NumberFormat("vi-VN");
const eventDateFormat = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

function friendlyAiError(error: unknown, endpointLabel: string): string {
  if (error instanceof ApiRequestError && [404, 405, 501].includes(error.status)) {
    return `Endpoint ${endpointLabel} chưa sẵn sàng trên máy chủ backend hiện tại.`;
  }
  return error instanceof Error ? error.message : "Không thể kết nối dịch vụ AI.";
}

function eventLabel(action: string): string {
  const labels: Record<string, string> = {
    create: "Thêm tài liệu",
    update: "Cập nhật tài liệu",
    delete: "Xóa tài liệu",
    search: "Tìm kiếm tài liệu",
    playground: "Thử câu hỏi",
  };
  const label = labels[action] ?? aiActionLabel(action);
  return label === action ? "Hoạt động khác" : label;
}

export function AdminAiHub() {
  const [models, setModels] = useState<string[]>([]);
  const [modelsNotice, setModelsNotice] = useState("");
  const [selectedModel, setSelectedModel] = useState("");

  // Settings state
  const [settings, setSettings] = useState<AdminAiSettings>({
    chat_model: "",
    analysis_model: "",
    mode: "balanced",
  });
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [settingsError, setSettingsError] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [testingProvider, setTestingProvider] = useState(false);
  const [providerTestResult, setProviderTestResult] = useState<AdminAiProviderTestResponse | null>(
    null,
  );

  // Usage + History state
  const [usage, setUsage] = useState<AdminAiUsageNormalized | null>(null);
  const [historyEvents, setHistoryEvents] = useState<AdminAiEvent[]>([]);
  const [loadingUsage, setLoadingUsage] = useState(true);
  const [usageError, setUsageError] = useState("");
  const [usageTick, setUsageTick] = useState(0);

  // Chat state
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const threadRef = useRef<HTMLDivElement>(null);
  const turnSeqRef = useRef(0);

  useEffect(() => {
    let active = true;
    async function loadModelsAndSettings() {
      setLoadingSettings(true);
      setSettingsError("");
      setModelsNotice("");

      const [modelsRes, settingsRes] = await Promise.allSettled([
        listAdminAiModels(),
        getAdminAiSettings(),
      ]);

      if (!active) return;

      if (modelsRes.status === "fulfilled") {
        const list = Array.isArray(modelsRes.value?.models) ? modelsRes.value.models : [];
        setModels(list);
      } else {
        setModelsNotice(friendlyAiError(modelsRes.reason, "GET /admin/ai/models"));
      }

      if (settingsRes.status === "fulfilled" && settingsRes.value) {
        setSettings({
          chat_model: settingsRes.value.chat_model ?? "",
          analysis_model: settingsRes.value.analysis_model ?? "",
          mode: (["economy", "balanced", "deep"].includes(settingsRes.value.mode)
            ? settingsRes.value.mode
            : "balanced") as AdminAiMode,
        });
      } else if (settingsRes.status === "rejected") {
        setSettingsError(friendlyAiError(settingsRes.reason, "GET /admin/ai/settings"));
      }

      setLoadingSettings(false);
    }

    void loadModelsAndSettings();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadUsage() {
      setLoadingUsage(true);
      setUsageError("");
      const [usageRes, historyRes] = await Promise.allSettled([
        getAdminAiUsage(),
        getAdminRagHistory(),
      ]);
      if (!active) return;

      const events =
        historyRes.status === "fulfilled" && Array.isArray(historyRes.value)
          ? historyRes.value
          : [];
      setHistoryEvents(events);

      if (usageRes.status === "fulfilled") {
        setUsage(normalizeAiUsage(usageRes.value, events));
      } else {
        setUsage(null);
        setUsageError(friendlyAiError(usageRes.reason, "GET /admin/ai/usage"));
      }
      setLoadingUsage(false);
    }
    void loadUsage();
    return () => {
      active = false;
    };
  }, [usageTick]);

  useEffect(() => {
    if (!threadRef.current) return;
    threadRef.current.scrollTop = threadRef.current.scrollHeight;
  }, [turns]);

  const modelChoices = useMemo(() => {
    const merged = new Set<string>(models);
    if (settings.chat_model) merged.add(settings.chat_model);
    if (settings.analysis_model) merged.add(settings.analysis_model);
    return [...merged];
  }, [models, settings.chat_model, settings.analysis_model]);

  async function handleAsk(text: string) {
    const trimmed = text.trim();
    if (!trimmed || asking) return;
    const turnId = `turn-${++turnSeqRef.current}`;
    const chosenModel = selectedModel || undefined;
    setQuestion("");
    setAsking(true);
    setTurns((prev) => [
      ...prev,
      {
        id: turnId,
        question: trimmed,
        modelUsed: chosenModel ?? (settings.analysis_model || settings.chat_model || "Mặc định"),
      },
    ]);

    try {
      const history = chatHistory(turns.map(t => ({ question: t.question, result: t.response })));
      const response = await askAdminAiChat(trimmed, chosenModel, history);
      setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, response } : t)));
      setUsageTick((v) => v + 1);
    } catch (cause) {
      const msg = friendlyAiError(cause, "POST /admin/ai/chat");
      setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, error: msg } : t)));
    } finally {
      setAsking(false);
    }
  }

  async function handleSaveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingSettings) return;
    setSavingSettings(true);
    setSettingsError("");
    const patch: AdminAiSettingsPatch = { mode: settings.mode };
    if (settings.chat_model.trim()) patch.chat_model = settings.chat_model.trim();
    if (settings.analysis_model.trim()) patch.analysis_model = settings.analysis_model.trim();
    try {
      const updated = await updateAdminAiSettings(patch);
      setSettings(updated);
      toast.success("Đã lưu cài đặt mô hình và chế độ AI.");
    } catch (cause) {
      const msg = friendlyAiError(cause, "PATCH /admin/ai/settings");
      setSettingsError(msg);
      toast.error(msg);
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleTestProvider() {
    if (testingProvider) return;
    setTestingProvider(true);
    setProviderTestResult(null);
    try {
      const result = await testAdminAiProvider();
      setProviderTestResult(result);
      toast.success(`Kết nối mô hình ${result.model} thành công.`);
    } catch (cause) {
      toast.error(friendlyAiError(cause, "POST /admin/ai/test"));
    } finally {
      setTestingProvider(false);
    }
  }

  return (
    <div className="space-y-6">
      <AdminHeading
        eyebrow="Trí tuệ nhân tạo"
        title="Trợ lý quản trị"
        description="Tra cứu bán hàng, tồn kho và chính sách cửa hàng."
        action={
          <Link
            href="/admin/rag"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-bg px-4 text-body-sm font-semibold text-fg transition-colors hover:border-brand-400 hover:text-brand-700"
          >
            <BookOpenText aria-hidden className="size-4 text-brand-600" />
            Kho tri thức &amp; chỉ mục
          </Link>
        }
      />

      <Tabs defaultValue="chat" className="w-full space-y-5">
        <TabsList className="group-data-horizontal/tabs:h-auto w-full flex-wrap justify-start gap-1 rounded-lg border border-border bg-bg p-1 sm:w-fit">
          <TabsTrigger value="chat" className="h-10 gap-2 rounded-md px-3 text-caption font-medium sm:text-body-sm">
            <MessageSquare aria-hidden className="size-4" />
            Trợ lý quản trị
          </TabsTrigger>
          <TabsTrigger value="settings" className="h-10 gap-2 rounded-md px-3 text-caption font-medium sm:text-body-sm">
            <Settings2 aria-hidden className="size-4" />
            Cài đặt mô hình
          </TabsTrigger>
          <TabsTrigger value="usage" className="h-10 gap-2 rounded-md px-3 text-caption font-medium sm:text-body-sm">
            <Activity aria-hidden className="size-4" />
            Thống kê &amp; nhật ký
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: ADMIN ASSISTANT CHAT */}
        <TabsContent value="chat" className="space-y-4">
          <section className="flex flex-col overflow-hidden rounded-xl border border-border bg-bg ">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-bg-subtle/70 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-lg bg-brand-600 text-white">
                  <Sparkles aria-hidden className="size-4" />
                </span>
                <div>
                  <h2 className="text-body-sm font-semibold text-navy-900">
                    Trợ lý quản trị CycleGo
                  </h2>
                  <p className="text-caption text-fg-muted">
                    Chế độ:{" "}
                    <strong className="text-navy-900">{AI_MODE_META[settings.mode].label}</strong> (
                    {AI_MODE_META[settings.mode].badge})
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2">
                  <span className="text-caption font-medium text-fg-muted">Mô hình:</span>
                  <select
                    aria-label="Chọn mô hình AI cho hội thoại"
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value)}
                    className="h-9 max-w-72 truncate rounded-lg border border-border bg-bg px-2.5 font-mono text-caption text-fg focus-visible:outline-2 focus-visible:outline-brand-600"
                  >
                    <option value="">
                      Mặc định ({settings.analysis_model || settings.chat_model || "theo cài đặt"})
                    </option>
                    {modelChoices.map((model) => (
                      <option key={model} value={model}>
                        {model}
                      </option>
                    ))}
                  </select>
                </label>

                {turns.length > 0 ? (
                  <StoreButton
                    variant="ghost"
                    size="sm"
                    disabled={asking}
                    onClick={() => setTurns([])}
                  >
                    <Trash2 aria-hidden className="size-3.5" />
                    Xóa hội thoại
                  </StoreButton>
                ) : null}
              </div>
            </div>

            {modelsNotice ? (
              <div className="flex items-center gap-2 border-b border-border bg-warning-50 px-4 py-2 text-caption text-warning-600">
                <AlertCircle aria-hidden className="size-3.5 shrink-0" />
                <span>{modelsNotice}</span>
              </div>
            ) : null}

            <div
              ref={threadRef}
              role="log"
              aria-label="Nội dung trò chuyện với Trợ lý AI"
              aria-busy={asking}
              className="min-h-[24rem] max-h-[34rem] space-y-5 overflow-y-auto p-4 sm:p-5"
            >
              {turns.length === 0 ? (
                <div className="mx-auto max-w-2xl space-y-5 py-6 text-center">
                  <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                    <Bot aria-hidden className="size-7" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-navy-900">
                      Hỏi trợ lý AI về doanh thu, nhập kho hoặc sản phẩm
                    </h3>
                    <p className="mt-1 text-body-sm text-fg-muted">
                      Trợ lý truy vấn trực tiếp số liệu doanh thu, xếp hạng SKU, gợi ý nhập kho 14 ngày và kho tài liệu cửa hàng.
                    </p>
                  </div>
                  <div className="grid gap-2 text-left sm:grid-cols-2">
                    {ADMIN_AI_SUGGESTIONS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void handleAsk(prompt)}
                        className="rounded-xl border border-border bg-bg-subtle/60 p-3 text-caption font-medium text-fg transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-900"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                turns.map((turn) => {
                  const metricEntries = formatAiMetricsEntries(turn.response?.metrics);
                  return (
                    <article key={turn.id} className="space-y-3">
                      <div className="ml-auto max-w-[82%] space-y-1 text-right">
                        <div className="inline-block rounded-2xl rounded-tr-sm bg-navy-900 px-4 py-2.5 text-left text-body-sm text-white dark:bg-brand-600">
                          {turn.question}
                        </div>
                        {turn.modelUsed ? (
                          <p className="font-mono text-caption text-fg-muted">
                            Mô hình: {turn.modelUsed}
                          </p>
                        ) : null}
                      </div>

                      {turn.response ? (
                        <div className="max-w-4xl space-y-3 rounded-2xl rounded-tl-sm border border-border bg-bg-subtle/60 p-4">
                          <AdminAnswer text={turn.response.answer} />

                          {metricEntries.length > 0 ? (
                            <dl className="flex flex-wrap gap-2 border-t border-border pt-3">
                              {metricEntries.map((m) => (
                                <div
                                  key={m.key}
                                  className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-caption"
                                >
                                  <dt className="text-caption text-fg-muted">{m.label}</dt>
                                  <dd className="font-semibold text-navy-900 tabular-nums">
                                    {m.value}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          ) : null}

                          {turn.response.products?.length > 0 ? (
                            <div className="space-y-2 border-t border-border pt-3">
                              <p className="text-caption font-semibold text-navy-900">
                                Sản phẩm liên quan ({turn.response.products.length})
                              </p>
                              <ul className="grid gap-2 sm:grid-cols-2">
                                {turn.response.products.map((item) => (
                                  <li
                                    key={item.variant_id}
                                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-bg p-2.5 text-caption"
                                  >
                                    <div className="min-w-0">
                                      <Link
                                        href={`/products/${encodeURIComponent(item.slug)}?variant_id=${item.variant_id}`}
                                        className="block truncate font-semibold text-navy-900 hover:text-brand-600 hover:underline"
                                      >
                                        {item.name}
                                      </Link>
                                      <p className="truncate text-caption text-fg-muted">
                                        {item.sku} · {formatVariantOptionsLabel(item, "Mặc định")}
                                      </p>
                                    </div>
                                    <div className="shrink-0 text-right tabular-nums">
                                      <Price
                                        size="sm"
                                        className="flex-col items-end"
                                        amount={item.final_price_minor ?? item.unit_price_minor}
                                        originalAmount={item.unit_price_minor}
                                      />
                                      <p
                                        className={cn(
                                          "text-caption",
                                          item.available_quantity > 0
                                            ? "text-success-600"
                                            : "text-danger-600",
                                        )}
                                      >
                                        {item.available_quantity > 0
                                          ? `Còn ${item.available_quantity}`
                                          : "Hết hàng"}
                                      </p>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ) : null}

                          {turn.response.sources?.length > 0 ? (
                            <details className="border-t border-border pt-2 text-caption text-fg-muted">
                              <summary className="cursor-pointer font-medium hover:text-fg">
                                Nguồn tham khảo ({turn.response.sources.length})
                              </summary>
                              <ol className="mt-2 space-y-1.5">
                                {turn.response.sources.map((src, i) => (
                                  <li
                                    key={i}
                                    className="rounded-lg border border-border bg-bg p-2.5"
                                  >
                                    <div className="flex items-center justify-between gap-2 font-semibold text-navy-900">
                                      <span>
                                        [{i + 1}] {src.title}
                                      </span>
                                      {typeof src.similarity === "number" ? (
                                        <span className="rounded bg-brand-50 px-1.5 py-0.5 text-caption text-brand-700 tabular-nums">
                                          {Math.round(src.similarity * 100)}% tương đồng
                                        </span>
                                      ) : null}
                                    </div>
                                    {src.content ? (
                                      <p className="mt-1 line-clamp-3 text-fg-muted">
                                        {src.content}
                                      </p>
                                    ) : null}
                                  </li>
                                ))}
                              </ol>
                            </details>
                          ) : null}
                        </div>
                      ) : turn.error ? (
                        <div
                          role="alert"
                          className="max-w-2xl rounded-xl border border-danger-600/25 bg-danger-50 p-3.5 text-body-sm text-danger-600"
                        >
                          <p>{turn.error}</p>
                          <StoreButton
                            variant="ghost"
                            size="sm"
                            className="mt-1 px-0 text-danger-600"
                            onClick={() => void handleAsk(turn.question)}
                          >
                            <RotateCcw aria-hidden className="size-3.5" />
                            Thử gửi lại
                          </StoreButton>
                        </div>
                      ) : (
                        <p
                          role="status"
                          className="text-body-sm text-fg-muted motion-safe:animate-pulse"
                        >
                          Trợ lý AI đang phân tích dữ liệu cửa hàng…
                        </p>
                      )}
                    </article>
                  );
                })
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAsk(question);
              }}
              className="flex gap-2 border-t border-border bg-bg-subtle/60 p-3"
            >
              <input
                aria-label="Nhập câu hỏi cho trợ lý quản trị"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                maxLength={2000}
                disabled={asking}
                placeholder="Hỏi về doanh thu, tồn kho, top sản phẩm hoặc chính sách cửa hàng…"
                className={cn(storeInputClasses, "flex-1")}
              />
              <StoreButton type="submit" loading={asking} disabled={!question.trim() || asking}>
                <Send aria-hidden className="size-4" />
                Gửi
              </StoreButton>
            </form>
          </section>
        </TabsContent>

        {/* TAB 2: AI SETTINGS + PROVIDER TEST */}
        <TabsContent value="settings">
          <form
            onSubmit={handleSaveSettings}
            className="max-w-3xl space-y-5 rounded-xl border border-border bg-bg p-5 "
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-navy-900">
                  Cài đặt mô hình &amp; chế độ AI
                </h2>
                <p className="text-body-sm text-fg-muted">
                  Chọn mô hình AI cho chatbot khách hàng, trợ lý phân tích quản trị và mức độ tra cứu tài liệu.
                </p>
              </div>
              <StoreButton
                type="button"
                variant="secondary"
                size="sm"
                loading={testingProvider}
                onClick={() => void handleTestProvider()}
              >
                <Zap aria-hidden className="size-4 text-brand-600" />
                Kiểm tra kết nối AI
              </StoreButton>
            </div>

            {providerTestResult ? (
              <div
                role="status"
                className="flex flex-wrap items-center gap-2 rounded-xl border border-success-600/25 bg-success-50 p-3 text-body-sm text-success-600"
              >
                <CheckCircle2 aria-hidden className="size-4 shrink-0" />
                <span>
                  Mô hình <strong className="font-mono">{providerTestResult.model}</strong> phản hồi:{" "}
                  “{providerTestResult.answer}”
                </span>
              </div>
            ) : null}

            {settingsError ? (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg bg-warning-50 p-3 text-body-sm text-warning-600"
              >
                <AlertCircle aria-hidden className="size-4 shrink-0" />
                <span>{settingsError}</span>
              </div>
            ) : null}

            {loadingSettings ? (
              <div className="space-y-3">
                <StoreSkeleton className="h-12 w-full" />
                <StoreSkeleton className="h-12 w-full" />
                <StoreSkeleton className="h-28 w-full" />
              </div>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <StoreField
                    label="Mô hình trò chuyện"
                    htmlFor="ai-chat-model"
                    hint="Dùng cho chatbot cửa hàng và phản hồi nhanh."
                  >
                    {modelChoices.length > 0 ? (
                      <select
                        id="ai-chat-model"
                        value={settings.chat_model}
                        disabled={savingSettings}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, chat_model: e.target.value }))
                        }
                        className={cn(storeInputClasses, "truncate font-mono text-caption")}
                      >
                        {!settings.chat_model ? <option value="">Chọn mô hình…</option> : null}
                        {modelChoices.map((model) => (
                          <option key={model} value={model}>
                            {model}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id="ai-chat-model"
                        value={settings.chat_model}
                        disabled={savingSettings}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, chat_model: e.target.value }))
                        }
                        placeholder="@cf/mistralai/mistral-small-3.1-24b-instruct"
                        className={cn(storeInputClasses, "truncate font-mono text-caption")}
                      />
                    )}
                  </StoreField>

                  <StoreField
                    label="Mô hình phân tích"
                    htmlFor="ai-analysis-model"
                    hint="Dùng cho Trợ lý quản trị và kiểm thử câu hỏi."
                  >
                    {modelChoices.length > 0 ? (
                      <select
                        id="ai-analysis-model"
                        value={settings.analysis_model}
                        disabled={savingSettings}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, analysis_model: e.target.value }))
                        }
                        className={cn(storeInputClasses, "truncate font-mono text-caption")}
                      >
                        {!settings.analysis_model ? <option value="">Chọn mô hình…</option> : null}
                        {modelChoices.map((model) => (
                          <option key={model} value={model}>
                            {model}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id="ai-analysis-model"
                        value={settings.analysis_model}
                        disabled={savingSettings}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, analysis_model: e.target.value }))
                        }
                        placeholder="@cf/meta/llama-3.3-70b-instruct-fp8-fast"
                        className={cn(storeInputClasses, "truncate font-mono text-caption")}
                      />
                    )}
                  </StoreField>
                </div>

                <fieldset className="space-y-2.5">
                  <legend className="text-body-sm font-semibold text-navy-900">
                    Chế độ truy xuất
                  </legend>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {(["economy", "balanced", "deep"] as const).map((mode) => {
                      const meta = AI_MODE_META[mode];
                      const active = settings.mode === mode;
                      return (
                        <label
                          key={mode}
                          className={cn(
                            "flex cursor-pointer flex-col justify-between gap-2 rounded-xl border-2 p-3.5 transition-colors",
                            active
                              ? "border-brand-600 bg-brand-50/70"
                              : "border-border bg-bg-subtle/50 hover:border-brand-400",
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-navy-900">{meta.label}</span>
                            <input
                              type="radio"
                              name="ai-mode"
                              value={mode}
                              checked={active}
                              disabled={savingSettings}
                              onChange={() => setSettings((prev) => ({ ...prev, mode }))}
                              className="mt-1 size-4 accent-brand-600"
                            />
                          </div>
                          <span className="inline-block w-fit rounded-full bg-bg px-2 py-0.5 text-caption font-medium text-brand-700 ring-1 ring-border">
                            {meta.badge}
                          </span>
                          <p className="text-caption leading-relaxed text-fg-muted">
                            {meta.description}
                          </p>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="flex justify-end border-t border-border pt-4">
                  <StoreButton type="submit" loading={savingSettings}>
                    Lưu cài đặt AI
                  </StoreButton>
                </div>
              </>
            )}
          </form>
        </TabsContent>

        {/* TAB 3: AI USAGE & HISTORY */}
        <TabsContent value="usage" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-navy-900">Thống kê sử dụng &amp; Nhật ký AI</h2>
              <p className="text-caption text-fg-muted">
                Tổng hợp số liệu sử dụng trợ lý và nhật ký hoạt động gần đây.
              </p>
            </div>
            <StoreButton
              variant="secondary"
              size="sm"
              disabled={loadingUsage}
              onClick={() => setUsageTick((v) => v + 1)}
            >
              <RefreshCw aria-hidden className="size-3.5" />
              Làm mới
            </StoreButton>
          </div>

          {loadingUsage ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <StoreSkeleton key={i} className="h-28 rounded-xl" />
              ))}
            </div>
          ) : usageError ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-warning-600/25 bg-warning-50 p-4 text-body-sm text-warning-600"
            >
              <AlertCircle aria-hidden className="size-4 shrink-0" />
              <span>{usageError}</span>
            </div>
          ) : usage ? (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <AdminKpiCard
                  label="Tổng lượt hội thoại"
                  value={numberFormat.format(usage.requests)}
                  icon={MessageSquare}
                  tone="brand"
                />
                <AdminKpiCard
                  label="Lượt gọi mô hình AI"
                  value={numberFormat.format(usage.provider_calls)}
                  hint="Bao gồm embedding & chat"
                  icon={Cpu}
                  tone="navy"
                />
                <AdminKpiCard
                  label="Thời gian xử lý TB"
                  value={`${numberFormat.format(usage.avg_elapsed_ms)} ms`}
                  hint={`Tổng: ${numberFormat.format(usage.elapsed_ms)} ms`}
                  icon={Clock}
                  tone="warning"
                />
                <AdminKpiCard
                  label="Tỷ lệ trúng bộ đệm"
                  value={usage.cache_hit_rate !== null ? `${usage.cache_hit_rate}%` : "—"}
                  hint="Trên 100 sự kiện gần nhất"
                  icon={Activity}
                  tone="success"
                />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <section className="rounded-xl border border-border bg-bg p-4 sm:p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-body font-semibold text-navy-900">
                      Lượt hội thoại &amp; gọi AI theo ngày
                    </h3>
                    <div className="flex items-center gap-3 text-caption text-fg-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          aria-hidden
                          className="size-2.5 rounded-[3px] bg-brand-600"
                        />
                        Hội thoại
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          aria-hidden
                          className="size-2.5 rounded-[3px] bg-navy-700"
                        />
                        Lượt gọi AI
                      </span>
                    </div>
                  </div>
                  {usage.daily.length === 0 ? (
                    <p className="py-14 text-center text-caption text-fg-muted">
                      Chưa có sự kiện hội thoại nào trong lịch sử.
                    </p>
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={usage.daily}
                          margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="var(--border)"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="date"
                            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            contentStyle={{
                              borderRadius: 8,
                              border: "1px solid var(--border)",
                              backgroundColor: "var(--background)",
                              fontSize: 12,
                            }}
                          />
                          <Bar dataKey="requests" name="Hội thoại" fill="var(--color-brand-600)" radius={[4, 4, 0, 0]} />
                          <Bar
                            dataKey="provider_calls"
                            name="Lượt gọi AI"
                            fill="var(--color-navy-700)"
                            radius={[4, 4, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </section>

                <section className="rounded-xl border border-border bg-bg p-4 sm:p-5">
                  <h3 className="mb-3 text-body font-semibold text-navy-900">
                    Chủ đề câu hỏi phổ biến
                  </h3>
                  {usage.by_topic.length === 0 ? (
                    <p className="py-14 text-center text-caption text-fg-muted">
                      Chưa có phân bổ chủ đề.
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {usage.by_topic.map((row) => (
                        <li
                          key={row.topic}
                          className="flex items-center justify-between gap-3 rounded-lg bg-bg-subtle px-3 py-2 text-body-sm"
                        >
                          <span className="font-medium text-navy-900">{row.label}</span>
                          <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-caption font-semibold tabular-nums text-brand-700">
                            {numberFormat.format(row.count)} lượt
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              {/* Recent AI Events Log */}
              <section className="overflow-hidden rounded-xl border border-border bg-bg">
                <div className="border-b border-border px-4 py-3">
                  <h3 className="text-body font-semibold text-navy-900">
                    Nhật ký sự kiện AI gần đây ({historyEvents.length})
                  </h3>
                </div>
                {historyEvents.length === 0 ? (
                  <p className="p-6 text-center text-caption text-fg-muted">
                    Chưa có nhật ký sự kiện AI.
                  </p>
                ) : (
                  <div className="max-h-80 overflow-auto">
                    <table className="w-full text-left text-caption">
                      <thead className="sticky top-0 border-b border-border bg-bg-subtle text-fg-muted">
                        <tr className="h-10">
                          <th className="px-4 py-2 font-semibold">Thời điểm</th>
                          <th className="px-4 py-2 font-semibold">Hành động</th>
                          <th className="px-4 py-2 font-semibold">Chủ đề / Nguồn</th>
                          <th className="px-4 py-2 text-right font-semibold">Đoạn / SKU</th>
                          <th className="px-4 py-2 text-right font-semibold">Gọi AI</th>
                          <th className="px-4 py-2 text-right font-semibold">Độ trễ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {historyEvents.slice(0, 30).map((ev) => (
                          <tr key={ev.id} className="h-10 hover:bg-bg-subtle/60">
                            <td className="px-4 py-2 tabular-nums text-fg-muted">
                              {ev.created_at
                                ? eventDateFormat.format(new Date(ev.created_at))
                                : "—"}
                            </td>
                            <td className="px-4 py-2 font-semibold text-navy-900">
                              {eventLabel(ev.action)}
                            </td>
                            <td className="px-4 py-2 text-fg-muted">{aiTopicLabel(ev.topic)}</td>
                            <td className="px-4 py-2 text-right tabular-nums text-fg-muted">
                              {ev.chunks} / {ev.skus}
                            </td>
                            <td className="px-4 py-2 text-right tabular-nums">
                              {ev.provider_calls}
                              {ev.cache_hit ? (
                                <span className="ml-1.5 rounded bg-success-50 px-1.5 py-0.5 text-caption font-semibold text-success-600">
                                  Đã lưu đệm
                                </span>
                              ) : null}
                            </td>
                            <td className="px-4 py-2 text-right tabular-nums text-fg-muted">
                              {numberFormat.format(ev.elapsed_ms)} ms
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          ) : null}
        </TabsContent>
      </Tabs>
    </div>
  );
}
