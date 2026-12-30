"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  BookOpenText,
  FileJson,
  FileText,
  FlaskConical,
  Package,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  EmptyState,
  StoreButton,
  StoreField,
  StoreSkeleton,
  storeInputClasses,
} from "@/components/storefront";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  formatAiMetricsEntries,
  type AdminAiChatResponse,
} from "@/lib/admin-ai";
import { askAdminAiChat, listAdminAiModels } from "@/lib/api/admin-ai";
import {
  askChatbot,
  createRagDocument,
  deleteRagDocument,
  listRagChunks,
  listRagDocuments,
  syncRagCatalog,
  type RagChunk,
  type RagDocument,
  type RagSourceType,
} from "@/lib/api/rag";
import { formatVnd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { formatVariantOptionsLabel } from "@/lib/variant-options";
import { AdminHeading, AdminKpiCard } from "../layout/admin-heading";

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Yêu cầu thất bại. Hãy thử lại.";

const SOURCE_TYPE_META = {
  catalog: { label: "Sản phẩm", icon: Package },
  json: { label: "JSON", icon: FileJson },
  text: { label: "Văn bản", icon: FileText },
} as const;

export function AdminRag() {
  const [documents, setDocuments] = useState<RagDocument[]>();
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [docSearch, setDocSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"all" | "catalog" | "text" | "json">("all");

  const [title, setTitle] = useState("");
  const [sourceType, setSourceType] = useState<RagSourceType>("text");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState("");
  const [target, setTarget] = useState<RagDocument | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // Playground state
  const [models, setModels] = useState<string[]>([]);
  const [playgroundModel, setPlaygroundModel] = useState("");
  const [playgroundMode, setPlaygroundMode] = useState<"admin" | "storefront">("admin");
  const [playgroundQuery, setPlaygroundQuery] = useState("");
  const [playgroundLoading, setPlaygroundLoading] = useState(false);
  const [playgroundError, setPlaygroundError] = useState("");
  const [playgroundResult, setPlaygroundResult] = useState<AdminAiChatResponse | null>(null);

  const replaces = documents?.some((item) => item.title === title.trim());

  useEffect(() => {
    let active = true;
    listRagDocuments()
      .then((items) => {
        if (active) {
          setDocuments(items);
          setLoadError("");
        }
      })
      .catch((error) => {
        if (active) setLoadError(errorText(error));
      });
    return () => {
      active = false;
    };
  }, [reload]);

  useEffect(() => {
    let active = true;
    listAdminAiModels()
      .then((res) => {
        if (active && Array.isArray(res?.models)) setModels(res.models);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const filteredDocs = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    return (documents ?? []).filter((doc) => {
      if (sourceFilter !== "all" && doc.source_type !== sourceFilter) return false;
      if (!q) return true;
      return doc.title.toLowerCase().includes(q);
    });
  }, [documents, docSearch, sourceFilter]);

  const stats = useMemo(() => {
    const list = documents ?? [];
    const totalChunks = list.reduce((sum, item) => sum + item.chunk_count, 0);
    const catalogCount = list.filter((d) => d.source_type === "catalog").length;
    const customCount = list.length - catalogCount;
    return { totalDocs: list.length, totalChunks, catalogCount, customCount };
  }, [documents]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setFormError("");
    setSaving(true);
    try {
      const saved = await createRagDocument({
        title: title.trim(),
        source_type: sourceType,
        content,
      });
      setDocuments((items) => [
        saved,
        ...(items ?? []).filter((item) => item.title !== saved.title),
      ]);
      setTitle("");
      setContent("");
      toast.success(`Đã nạp "${saved.title}" thành ${saved.chunk_count} đoạn.`);
    } catch (error) {
      setFormError(errorText(error));
    } finally {
      setSaving(false);
    }
  }

  async function sync() {
    if (syncing) return;
    setSyncing(true);
    setSyncError("");
    try {
      const { updated, unchanged, removed } = await syncRagCatalog();
      toast.success(
        `Đồng bộ xong: ${updated} cập nhật, ${unchanged} không đổi, ${removed} đã gỡ.`,
      );
    } catch (error) {
      setSyncError(errorText(error));
    } finally {
      setSyncing(false);
      setReload((value) => value + 1);
    }
  }

  async function confirmDelete() {
    if (!target || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteRagDocument(target.id);
      setDocuments((items) => items?.filter((item) => item.id !== target.id));
      toast.success(`Đã xóa "${target.title}".`);
      setTarget(null);
    } catch (error) {
      setDeleteError(errorText(error));
    } finally {
      setDeleting(false);
    }
  }

  async function runPlayground(event: FormEvent) {
    event.preventDefault();
    const q = playgroundQuery.trim();
    if (!q || playgroundLoading) return;
    setPlaygroundLoading(true);
    setPlaygroundError("");
    try {
      if (playgroundMode === "admin") {
        const res = await askAdminAiChat(q, playgroundModel || undefined);
        setPlaygroundResult(res);
      } else {
        const res = await askChatbot(q);
        setPlaygroundResult({
          answer: res.answer,
          sources: res.sources,
          products: res.products,
          metrics: null,
        });
      }
    } catch (error) {
      setPlaygroundError(errorText(error));
    } finally {
      setPlaygroundLoading(false);
    }
  }

  const playgroundMetrics = formatAiMetricsEntries(playgroundResult?.metrics);

  return (
    <div className="min-w-0 space-y-6">
      <AdminHeading
        eyebrow="Trí tuệ nhân tạo · RAG"
        title="Kho tri thức RAG &amp; Playground"
        description="Quản lý tài liệu tham khảo cho chatbot, đồng bộ danh mục sản phẩm và kiểm thử độ chính xác truy xuất trực tiếp."
        action={
          <>
            <Link
              href="/admin/ai"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-bg px-4 text-body-sm font-semibold text-fg hover:border-brand-400 hover:text-brand-700"
            >
              <Sparkles aria-hidden className="size-4 text-brand-600" />
              Trợ lý AI
            </Link>
            <StoreButton loading={syncing} onClick={() => void sync()}>
              {!syncing && <RefreshCw aria-hidden="true" />}
              {syncing ? "Đang đồng bộ…" : "Đồng bộ sản phẩm"}
            </StoreButton>
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminKpiCard
          label="Tổng tài liệu"
          value={documents ? stats.totalDocs : "—"}
          icon={BookOpenText}
          tone="brand"
        />
        <AdminKpiCard
          label="Tổng đoạn (chunks)"
          value={documents ? stats.totalChunks : "—"}
          icon={FileText}
          tone="navy"
        />
        <AdminKpiCard
          label="Đồng bộ từ sản phẩm"
          value={documents ? stats.catalogCount : "—"}
          icon={Package}
          tone="success"
        />
        <AdminKpiCard
          label="Tài liệu tùy chỉnh"
          value={documents ? stats.customCount : "—"}
          icon={FileJson}
          tone="warning"
        />
      </div>

      {syncError ? (
        <p role="alert" className="rounded-xl bg-danger-50 p-3.5 text-body-sm text-danger-600">
          {syncError} Phần đã đồng bộ được giữ lại, bấm lại để làm tiếp.
        </p>
      ) : null}

      <Tabs defaultValue="knowledge" className="w-full space-y-5">
        <TabsList className="h-11 w-full justify-start rounded-xl border border-border bg-bg p-1 sm:w-fit">
          <TabsTrigger value="knowledge" className="gap-2 rounded-lg px-4 text-body-sm font-semibold">
            <BookOpenText aria-hidden className="size-4" />
            Kho tri thức ({documents?.length ?? 0})
          </TabsTrigger>
          <TabsTrigger value="playground" className="gap-2 rounded-lg px-4 text-body-sm font-semibold">
            <FlaskConical aria-hidden className="size-4" />
            Playground kiểm thử RAG
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: KNOWLEDGE BASE */}
        <TabsContent value="knowledge">
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
            <form
              onSubmit={save}
              className="min-w-0 space-y-4 rounded-xl border border-border bg-bg p-4 shadow-2xs sm:p-6"
            >
              <div>
                <h2 className="text-lg font-bold text-navy-900">Nạp tài liệu mới</h2>
                <p className="text-caption text-fg-muted">
                  Tài liệu sẽ tự động tách đoạn và đánh chỉ mục vector cho chatbot và trợ lý AI.
                </p>
              </div>
              <StoreField
                label="Tên tài liệu"
                htmlFor="rag-title"
                required
                hintId="rag-title-hint"
                hint={
                  replaces
                    ? "Tên này đã tồn tại. Nạp lại sẽ ghi đè nội dung cũ."
                    : "Nạp lại cùng tên sẽ tự động cập nhật nội dung cũ."
                }
              >
                <input
                  id="rag-title"
                  required
                  maxLength={200}
                  value={title}
                  disabled={saving}
                  aria-describedby="rag-title-hint"
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Ví dụ: Bảng chọn size xe địa hình 2026"
                  className={storeInputClasses}
                />
              </StoreField>
              <StoreField label="Định dạng" htmlFor="rag-type">
                <select
                  id="rag-type"
                  value={sourceType}
                  disabled={saving}
                  className={storeInputClasses}
                  onChange={(event) => setSourceType(event.target.value as RagSourceType)}
                >
                  <option value="text">Văn bản (Text / Markdown)</option>
                  <option value="json">JSON có cấu trúc</option>
                </select>
              </StoreField>
              <StoreField
                label="Nội dung"
                htmlFor="rag-content"
                required
                hintId="rag-content-hint"
                hint="Ghi chính xác tên sản phẩm hoặc mã SKU để chatbot gắn được thẻ sản phẩm."
              >
                <textarea
                  id="rag-content"
                  required
                  maxLength={100000}
                  rows={10}
                  value={content}
                  disabled={saving}
                  aria-describedby="rag-content-hint"
                  onChange={(event) => setContent(event.target.value)}
                  placeholder={
                    sourceType === "text"
                      ? "Dán nội dung hướng dẫn, chính sách bảo hành, bảng chọn size…"
                      : '[{"name": "Trail X1", "size": "M", "height_cm": "165-175"}]'
                  }
                  className={cn(
                    storeInputClasses,
                    "h-auto py-2.5",
                    sourceType === "json" && "font-mono text-body-sm",
                  )}
                />
              </StoreField>
              {formError ? (
                <p role="alert" className="text-body-sm text-danger-600">
                  {formError}
                </p>
              ) : null}
              <StoreButton type="submit" loading={saving} disabled={!title.trim() || !content.trim()}>
                {saving ? "Đang nạp…" : replaces ? "Cập nhật tài liệu" : "Nạp tài liệu"}
              </StoreButton>
            </form>

            <section
              aria-label="Danh sách tài liệu RAG"
              className="min-w-0 space-y-4 rounded-xl border border-border bg-bg p-4 shadow-2xs sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-navy-900">
                  Tài liệu đã nạp ({filteredDocs.length})
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { value: "all", label: "Tất cả" },
                      { value: "catalog", label: "Sản phẩm" },
                      { value: "text", label: "Văn bản" },
                      { value: "json", label: "JSON" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={sourceFilter === opt.value}
                      onClick={() => setSourceFilter(opt.value)}
                      className={cn(
                        "h-8 rounded-lg px-2.5 text-caption font-medium transition-colors",
                        sourceFilter === opt.value
                          ? "bg-brand-600 text-white"
                          : "bg-navy-50 text-navy-700 hover:bg-navy-100",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="relative block">
                <span className="sr-only">Tìm tài liệu theo tên</span>
                <Search
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
                />
                <input
                  type="search"
                  value={docSearch}
                  onChange={(e) => setDocSearch(e.target.value)}
                  placeholder="Tìm kiếm tài liệu theo tiêu đề…"
                  className={cn(storeInputClasses, "h-10 pl-9 text-body-sm")}
                />
              </label>

              {loadError ? (
                <div role="alert">
                  <EmptyState title="Không tải được tài liệu" description={loadError}>
                    <StoreButton variant="secondary" onClick={() => setReload((v) => v + 1)}>
                      Thử lại
                    </StoreButton>
                  </EmptyState>
                </div>
              ) : !documents ? (
                <div role="status" className="space-y-3">
                  <span className="sr-only">Đang tải tài liệu…</span>
                  <StoreSkeleton className="h-12 w-full" />
                  <StoreSkeleton className="h-12 w-full" />
                  <StoreSkeleton className="h-12 w-full" />
                </div>
              ) : filteredDocs.length === 0 ? (
                <EmptyState
                  title={documents.length === 0 ? "Chưa có tài liệu" : "Không tìm thấy tài liệu"}
                  description={
                    documents.length === 0
                      ? "Nạp tài liệu đầu tiên hoặc bấm Đồng bộ sản phẩm để chatbot bắt đầu học."
                      : "Thử đổi từ khóa hoặc bộ lọc định dạng."
                  }
                />
              ) : (
                <ul className="max-h-[34rem] divide-y divide-border overflow-y-auto pr-1">
                  {filteredDocs.map((item) => (
                    <li key={item.id} className="flex items-start gap-2 py-2.5">
                      <DocumentChunks document={item} />
                      <StoreButton
                        variant="ghost"
                        aria-label={`Xóa ${item.title}`}
                        className="size-10 shrink-0 px-0 text-danger-600 hover:bg-danger-50 hover:text-danger-600"
                        onClick={() => {
                          setDeleteError("");
                          setTarget(item);
                        }}
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </StoreButton>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </TabsContent>

        {/* TAB 2: RAG PLAYGROUND */}
        <TabsContent value="playground">
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
            <form
              onSubmit={runPlayground}
              className="space-y-4 rounded-xl border border-border bg-bg p-5 shadow-2xs"
            >
              <div>
                <h2 className="text-lg font-bold text-navy-900">Kiểm thử truy xuất RAG</h2>
                <p className="text-caption text-fg-muted">
                  Chạy thử câu hỏi để đánh giá chất lượng câu trả lời, độ tương đồng từng đoạn tài liệu và sản phẩm được gợi ý.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <StoreField label="Kênh kiểm thử" htmlFor="pg-channel">
                  <select
                    id="pg-channel"
                    value={playgroundMode}
                    onChange={(e) => setPlaygroundMode(e.target.value as "admin" | "storefront")}
                    className={cn(storeInputClasses, "h-10 text-body-sm")}
                  >
                    <option value="admin">Admin AI (/admin/ai/chat)</option>
                    <option value="storefront">Chatbot cửa hàng (/rag/chat)</option>
                  </select>
                </StoreField>

                <StoreField label="Mô hình AI" htmlFor="pg-model">
                  <select
                    id="pg-model"
                    value={playgroundModel}
                    disabled={playgroundMode !== "admin"}
                    onChange={(e) => setPlaygroundModel(e.target.value)}
                    className={cn(storeInputClasses, "h-10 font-mono text-caption")}
                  >
                    <option value="">Mặc định theo cài đặt</option>
                    {models.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </StoreField>
              </div>

              <StoreField label="Câu hỏi kiểm thử" htmlFor="pg-query" required>
                <textarea
                  id="pg-query"
                  rows={4}
                  maxLength={2000}
                  value={playgroundQuery}
                  onChange={(e) => setPlaygroundQuery(e.target.value)}
                  placeholder="VD: Người cao 1m72 nên chọn xe địa hình size nào và có sẵn hàng không?"
                  className={cn(storeInputClasses, "h-auto py-2.5 text-body-sm")}
                />
              </StoreField>

              <div className="flex flex-wrap gap-1.5">
                {[
                  "Chính sách đổi trả và bảo hành xe đạp là gì?",
                  "Xe gravel nào còn hàng dưới 20 triệu?",
                  "Tư vấn chọn size khung cho chiều cao 1m70",
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setPlaygroundQuery(sample)}
                    className="rounded-full border border-border bg-bg-subtle px-2.5 py-1 text-[11px] text-fg-muted hover:border-brand-400 hover:text-brand-700"
                  >
                    {sample}
                  </button>
                ))}
              </div>

              {playgroundError ? (
                <p role="alert" className="rounded-lg bg-danger-50 p-3 text-body-sm text-danger-600">
                  {playgroundError}
                </p>
              ) : null}

              <StoreButton
                type="submit"
                loading={playgroundLoading}
                disabled={!playgroundQuery.trim() || playgroundLoading}
              >
                <Send aria-hidden className="size-4" />
                Chạy kiểm thử
              </StoreButton>
            </form>

            <section
              aria-label="Kết quả kiểm thử RAG"
              className="space-y-4 rounded-xl border border-border bg-bg p-5 shadow-2xs"
            >
              <h2 className="text-lg font-bold text-navy-900">Kết quả phân tích &amp; truy xuất</h2>
              {playgroundLoading ? (
                <div className="space-y-3">
                  <StoreSkeleton className="h-24 w-full" />
                  <StoreSkeleton className="h-20 w-full" />
                </div>
              ) : !playgroundResult ? (
                <EmptyState
                  icon={<FlaskConical aria-hidden className="size-8 text-fg-muted" />}
                  title="Chưa có kết quả kiểm thử"
                  description="Nhập một câu hỏi ở cột bên trái và bấm Chạy kiểm thử để xem câu trả lời và các đoạn tri thức được trích dẫn."
                />
              ) : (
                <div className="space-y-4">
                  <div className="rounded-xl border border-border bg-bg-subtle/60 p-4">
                    <p className="mb-1 text-caption font-semibold text-brand-600 uppercase">
                      Câu trả lời AI
                    </p>
                    <p className="whitespace-pre-line text-body-sm leading-relaxed text-fg">
                      {playgroundResult.answer}
                    </p>
                  </div>

                  {playgroundMetrics.length > 0 ? (
                    <dl className="flex flex-wrap gap-2">
                      {playgroundMetrics.map((m) => (
                        <div
                          key={m.key}
                          className="rounded-lg border border-border bg-bg-subtle px-3 py-1.5 text-caption"
                        >
                          <dt className="text-[11px] text-fg-muted">{m.label}</dt>
                          <dd className="font-semibold text-navy-900 tabular-nums">{m.value}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}

                  <div className="space-y-2">
                    <h3 className="text-body-sm font-semibold text-navy-900">
                      Đoạn tri thức truy xuất ({playgroundResult.sources?.length ?? 0})
                    </h3>
                    {playgroundResult.sources?.length ? (
                      <ul className="space-y-2">
                        {playgroundResult.sources.map((src, idx) => {
                          const score =
                            typeof src.similarity === "number"
                              ? Math.max(0, Math.min(100, Math.round(src.similarity * 100)))
                              : null;
                          return (
                            <li
                              key={idx}
                              className="space-y-1.5 rounded-xl border border-border bg-bg-subtle/40 p-3 text-caption"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-navy-900">
                                  #{idx + 1} · {src.title}
                                </span>
                                {score !== null ? (
                                  <span className="rounded-full bg-brand-50 px-2 py-0.5 font-semibold text-brand-700 tabular-nums">
                                    {score}% khớp
                                  </span>
                                ) : null}
                              </div>
                              {score !== null ? (
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
                                  <div
                                    className="h-full rounded-full bg-brand-600"
                                    style={{ width: `${score}%` }}
                                  />
                                </div>
                              ) : null}
                              <p className="whitespace-pre-wrap text-fg-muted">{src.content}</p>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="text-caption text-fg-muted">
                        Không có đoạn tài liệu nào được trích dẫn.
                      </p>
                    )}
                  </div>

                  {playgroundResult.products?.length > 0 ? (
                    <div className="space-y-2 border-t border-border pt-3">
                      <h3 className="text-body-sm font-semibold text-navy-900">
                        Sản phẩm gợi ý ({playgroundResult.products.length})
                      </h3>
                      <ul className="grid gap-2 sm:grid-cols-2">
                        {playgroundResult.products.map((prod) => (
                          <li
                            key={prod.variant_id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-border bg-bg-subtle/50 p-2.5 text-caption"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-navy-900">{prod.name}</p>
                              <p className="truncate text-[11px] text-fg-muted">
                                {prod.sku} · {formatVariantOptionsLabel(prod, "Mặc định")}
                              </p>
                            </div>
                            <span className="shrink-0 font-semibold text-brand-600 tabular-nums">
                              {formatVnd(prod.unit_price_minor)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              )}
            </section>
          </div>
        </TabsContent>
      </Tabs>

      <AlertDialog
        open={target !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setTarget(null);
        }}
      >
        <AlertDialogContent className="max-w-md rounded-xl border border-border bg-bg p-6 text-fg sm:max-w-md">
          <AlertDialogHeader className="text-left sm:place-items-start">
            <AlertDialogTitle className="text-h3 text-navy-900">
              Xóa {target ? `"${target.title}"` : "tài liệu"}?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-body-sm text-fg-muted">
              Chatbot và trợ lý AI sẽ ngừng dùng nội dung này. Hành động không thể hoàn tác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError ? (
            <p role="alert" className="text-body-sm text-danger-600">
              {deleteError}
            </p>
          ) : null}
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <StoreButton variant="secondary" disabled={deleting} onClick={() => setTarget(null)}>
              Hủy
            </StoreButton>
            <StoreButton variant="danger" loading={deleting} onClick={() => void confirmDelete()}>
              Xóa tài liệu
            </StoreButton>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function DocumentChunks({ document }: { document: RagDocument }) {
  const [chunks, setChunks] = useState<RagChunk[]>();
  const [error, setError] = useState("");
  const meta = SOURCE_TYPE_META[document.source_type] ?? SOURCE_TYPE_META.text;
  const Icon = meta.icon;

  return (
    <details
      className="min-w-0 flex-1"
      onToggle={async (event) => {
        if (!event.currentTarget.open || chunks) return;
        setError("");
        try {
          setChunks(await listRagChunks(document.id));
        } catch (reason) {
          setError(errorText(reason));
        }
      }}
    >
      <summary className="flex min-h-10 cursor-pointer items-center gap-2 py-2 text-body-sm font-semibold wrap-anywhere text-fg">
        <Icon aria-hidden className="size-4 shrink-0 text-brand-600" />
        <span className="truncate">{document.title}</span>
        <span className="ml-auto shrink-0 rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-medium text-navy-700">
          {meta.label} · {document.chunk_count} đoạn
        </span>
      </summary>
      {error ? (
        <p role="alert" className="py-2 text-body-sm text-danger-600">
          {error}
        </p>
      ) : !chunks ? (
        <p role="status" className="py-2 text-body-sm text-fg-muted">
          Đang tải các đoạn…
        </p>
      ) : (
        <ol className="max-h-72 space-y-2 overflow-y-auto pt-2 pb-1">
          {chunks.map((chunk) => (
            <li
              key={chunk.chunk_index}
              className="rounded-lg bg-bg-subtle p-3 text-caption wrap-anywhere whitespace-pre-wrap text-fg"
            >
              <b className="text-brand-700">#{chunk.chunk_index + 1}</b> {chunk.content}
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}
