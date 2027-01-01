"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  BookOpenText,
  CheckCircle2,
  Database,
  FileJson,
  FileText,
  FlaskConical,
  Package,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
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
  aiTopicLabel,
  formatAiMetricsEntries,
  type AdminAiChatResponse,
  type RagReindexResult,
} from "@/lib/admin-ai";
import {
  askRagPlayground,
  estimateRagReindex,
  type ReindexEstimate,
  listAdminAiModels,
  reindexRagBatch,
  rollbackRagIndex,
  searchRagVector,
  switchRagIndex,
} from "@/lib/api/admin-ai";
import {
  askChatbot,
  createRagDocument,
  deleteRagDocument,
  getRagDocumentOriginal,
  listRagChunks,
  listRagDocuments,
  syncRagCatalog,
  updateRagDocument,
  type RagChunk,
  type RagDocument,
  type RagSourceType,
} from "@/lib/api/rag";
import { Price } from "@/components/storefront/price";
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

type PlaygroundChannel = "playground" | "search" | "storefront";

export function AdminRag() {
  const [documents, setDocuments] = useState<RagDocument[]>();
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [docSearch, setDocSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"all" | "catalog" | "text" | "json">("all");

  // Create / Edit document form
  const [editingDocId, setEditingDocId] = useState<number | null>(null);
  const [loadingOriginalId, setLoadingOriginalId] = useState<number | null>(null);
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

  // Reindex / Switch / Rollback state
  const [reindexLimit, setReindexLimit] = useState("10");
  const [reindexing, setReindexing] = useState(false);
  const [reindexResult, setReindexResult] = useState<RagReindexResult | null>(null);
  const [switchingIndex, setSwitchingIndex] = useState(false);
  const [activeVersion, setActiveVersion] = useState<number | null>(null);
  const [reindexError, setReindexError] = useState("");

  const [estimateRevision, setEstimateRevision] = useState(0);
  const [estimate, setEstimate] = useState<{ revision: number; data?: ReindexEstimate; error?: string }>();
  const preview = estimate?.revision === estimateRevision ? estimate : undefined;

  useEffect(() => {
    if (!estimateRevision) return;
    let current = true;
    estimateRagReindex()
      .then((data) => {
        if (current) setEstimate({ revision: estimateRevision, data });
      })
      .catch((error) => {
        if (current) setEstimate({ revision: estimateRevision, error: errorText(error) });
      });
    return () => { current = false; };
  }, [estimateRevision]);

  // Playground state
  const [models, setModels] = useState<string[]>([]);
  const [playgroundModel, setPlaygroundModel] = useState("");
  const [playgroundChannel, setPlaygroundChannel] = useState<PlaygroundChannel>("playground");
  const [playgroundQuery, setPlaygroundQuery] = useState("");
  const [playgroundLoading, setPlaygroundLoading] = useState(false);
  const [playgroundError, setPlaygroundError] = useState("");
  const [playgroundResult, setPlaygroundResult] = useState<AdminAiChatResponse | null>(null);

  const replaces =
    editingDocId === null && documents?.some((item) => item.title === title.trim());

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

  async function startEditDocument(doc: RagDocument) {
    if (doc.source_type === "catalog" || loadingOriginalId !== null) return;
    setLoadingOriginalId(doc.id);
    setFormError("");
    try {
      const original = await getRagDocumentOriginal(doc.id);
      setEditingDocId(doc.id);
      setTitle(original.title);
      setSourceType(original.source_type === "json" ? "json" : "text");
      setContent(original.content);
      toast.info(`Đang sửa tài liệu “${original.title}”.`);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setLoadingOriginalId(null);
    }
  }

  function cancelEditDocument() {
    setEditingDocId(null);
    setTitle("");
    setSourceType("text");
    setContent("");
    setFormError("");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setFormError("");
    setSaving(true);
    try {
      const payload = { title: title.trim(), source_type: sourceType, content };
      const saved =
        editingDocId !== null
          ? await updateRagDocument(editingDocId, payload)
          : await createRagDocument(payload);
      setDocuments((items) => [
        saved,
        ...(items ?? []).filter((item) => item.id !== saved.id && item.title !== saved.title),
      ]);
      toast.success(
        editingDocId !== null
          ? `Đã cập nhật “${saved.title}” (${saved.chunk_count} đoạn).`
          : `Đã nạp “${saved.title}” thành ${saved.chunk_count} đoạn.`,
      );
      cancelEditDocument();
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
      if (editingDocId === target.id) cancelEditDocument();
      toast.success(`Đã xóa “${target.title}”.`);
      setTarget(null);
    } catch (error) {
      setDeleteError(errorText(error));
    } finally {
      setDeleting(false);
    }
  }

  async function runReindex(runUntilReady: boolean) {
    if (reindexing) return;
    const batchSize = Math.min(100, Math.max(1, Number(reindexLimit) || 10));
    setReindexing(true);
    setReindexError("");
    let totalProcessed = 0;
    try {
      let last: RagReindexResult | null = null;
      const maxSteps = runUntilReady ? 30 : 1;
      for (let step = 0; step < maxSteps; step++) {
        const res = await reindexRagBatch(batchSize);
        totalProcessed += res.processed;
        last = { ...res, processed: totalProcessed };
        setReindexResult(last);
        if (res.ready || res.processed === 0) break;
      }
      if (last) {
        toast.success(
          last.ready
            ? `Chỉ mục v${last.version} đã sẵn sàng (${last.processed} tài liệu đã xử lý). Bạn có thể bấm Kích hoạt.`
            : `Đã xử lý ${last.processed} tài liệu cho v${last.version}. Bấm tiếp để hoàn tất.`,
        );
      }
    } catch (error) {
      setReindexError(errorText(error));
    } finally {
      setReindexing(false);
      setEstimateRevision((n) => n + 1);
    }
  }

  async function handleSwitchOrRollback(rollback: boolean) {
    if (switchingIndex) return;
    setSwitchingIndex(true);
    setReindexError("");
    try {
      const res = rollback ? await rollbackRagIndex() : await switchRagIndex();
      setActiveVersion(res.active_version);
      toast.success(
        rollback
          ? `Đã khôi phục về phiên bản chỉ mục v${res.active_version}.`
          : `Đã kích hoạt phiên bản chỉ mục v${res.active_version}.`,
      );
      setReload((v) => v + 1);
    } catch (error) {
      setReindexError(errorText(error));
    } finally {
      setSwitchingIndex(false);
      setEstimateRevision((n) => n + 1);
    }
  }

  async function runPlayground(event: FormEvent) {
    event.preventDefault();
    const q = playgroundQuery.trim();
    if (!q || playgroundLoading) return;
    setPlaygroundLoading(true);
    setPlaygroundError("");
    try {
      if (playgroundChannel === "playground") {
        const res = await askRagPlayground(q, playgroundModel || undefined);
        setPlaygroundResult(res);
      } else if (playgroundChannel === "search") {
        const res = await searchRagVector(q);
        setPlaygroundResult({
          answer: `Chế độ tìm kiếm vector thuần — Chủ đề nhận diện: ${aiTopicLabel(res.topic)} (${res.sources.length} đoạn khớp).`,
          sources: res.sources,
          products: [],
          metrics: { topic: res.topic, chunks: res.sources.length },
        });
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
        title="Kho tri thức RAG, Reindex &amp; Playground"
        description="Nạp, chỉnh sửa tài liệu tri thức, đồng bộ sản phẩm, xây dựng/chuyển đổi phiên bản chỉ mục vector và kiểm thử truy xuất."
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

      <Tabs defaultValue="knowledge" className="w-full space-y-5"
        onValueChange={(tab) => { if (tab === "reindex") setEstimateRevision((n) => n + 1); }}
      >
        <TabsList className="h-11 w-full justify-start rounded-xl border border-border bg-bg p-1 sm:w-fit">
          <TabsTrigger value="knowledge" className="gap-2 rounded-lg px-4 text-body-sm font-semibold">
            <BookOpenText aria-hidden className="size-4" />
            Kho tri thức ({documents?.length ?? 0})
          </TabsTrigger>
          <TabsTrigger value="playground" className="gap-2 rounded-lg px-4 text-body-sm font-semibold">
            <FlaskConical aria-hidden className="size-4" />
            Playground &amp; Tìm kiếm
          </TabsTrigger>
          <TabsTrigger value="reindex" className="gap-2 rounded-lg px-4 text-body-sm font-semibold">
            <Database aria-hidden className="size-4" />
            Quản lý chỉ mục (Reindex)
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: KNOWLEDGE BASE */}
        <TabsContent value="knowledge">
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
            <form
              onSubmit={save}
              className="min-w-0 space-y-4 rounded-xl border border-border bg-bg p-4 shadow-2xs sm:p-6"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-navy-900">
                    {editingDocId !== null ? `Chỉnh sửa tài liệu #${editingDocId}` : "Nạp tài liệu mới"}
                  </h2>
                  <p className="text-caption text-fg-muted">
                    Tài liệu sẽ tự động tách đoạn và tạo vector nhúng cho phiên bản chỉ mục hiện hành.
                  </p>
                </div>
                {editingDocId !== null ? (
                  <StoreButton
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={saving}
                    onClick={cancelEditDocument}
                  >
                    Hủy sửa
                  </StoreButton>
                ) : null}
              </div>

              <StoreField
                label="Tên tài liệu"
                htmlFor="rag-title"
                required
                hintId="rag-title-hint"
                hint={
                  replaces
                    ? "Tên này đã tồn tại. Nạp lại sẽ ghi đè nội dung cũ."
                    : "Nạp lại cùng tên hoặc sửa trực tiếp sẽ tự động cập nhật vector."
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
                {saving
                  ? "Đang lưu…"
                  : editingDocId !== null
                    ? "Lưu cập nhật tài liệu"
                    : replaces
                      ? "Ghi đè tài liệu"
                      : "Nạp tài liệu"}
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
                    <li key={item.id} className="flex items-start gap-1.5 py-2.5">
                      <DocumentChunks document={item} />
                      {item.source_type !== "catalog" ? (
                        <StoreButton
                          variant="ghost"
                          aria-label={`Sửa ${item.title}`}
                          title="Chỉnh sửa tài liệu"
                          loading={loadingOriginalId === item.id}
                          disabled={loadingOriginalId !== null && loadingOriginalId !== item.id}
                          className="size-10 shrink-0 px-0"
                          onClick={() => void startEditDocument(item)}
                        >
                          <Pencil aria-hidden="true" className="size-4" />
                        </StoreButton>
                      ) : null}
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

        {/* TAB 2: RAG PLAYGROUND & VECTOR SEARCH */}
        <TabsContent value="playground">
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
            <form
              onSubmit={runPlayground}
              className="space-y-4 rounded-xl border border-border bg-bg p-5 shadow-2xs"
            >
              <div>
                <h2 className="text-lg font-bold text-navy-900">Kiểm thử truy xuất &amp; Playground</h2>
                <p className="text-caption text-fg-muted">
                  So sánh kết quả giữa Admin Playground, tìm kiếm vector thuần và chatbot cửa hàng.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <StoreField label="Kênh kiểm thử" htmlFor="pg-channel">
                  <select
                    id="pg-channel"
                    value={playgroundChannel}
                    onChange={(e) => setPlaygroundChannel(e.target.value as PlaygroundChannel)}
                    className={cn(storeInputClasses, "h-10 text-body-sm")}
                  >
                    <option value="playground">Admin Playground (/admin/rag/playground)</option>
                    <option value="search">Tìm kiếm vector thuần (/admin/rag/search)</option>
                    <option value="storefront">Chatbot cửa hàng (/rag/chat)</option>
                  </select>
                </StoreField>

                <StoreField label="Mô hình AI" htmlFor="pg-model">
                  <select
                    id="pg-model"
                    value={playgroundModel}
                    disabled={playgroundChannel !== "playground"}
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
                  description="Nhập câu hỏi và chọn kênh kiểm thử ở cột bên trái để xem độ khớp vector và câu trả lời."
                />
              ) : (
                <div className="space-y-4">
                  <div className="rounded-xl border border-border bg-bg-subtle/60 p-4">
                    <p className="mb-1 text-caption font-semibold text-brand-600 uppercase">
                      Phản hồi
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
                            <Price
                              size="sm"
                              amount={prod.final_price_minor ?? prod.unit_price_minor}
                              originalAmount={prod.unit_price_minor}
                            />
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

        {/* TAB 3: REINDEX / SWITCH / ROLLBACK */}
        <TabsContent value="reindex">
          <div className="max-w-3xl space-y-5 rounded-xl border border-border bg-bg p-5 shadow-2xs sm:p-6">
            <div>
              <h2 className="text-lg font-bold text-navy-900">
                Xây dựng &amp; Chuyển đổi chỉ mục vector (Zero-downtime Reindex)
              </h2>
              <p className="mt-1 text-body-sm text-fg-muted">
                Xây lại chỉ mục vector sang phiên bản ứng viên theo từng lô tài liệu, sau đó kích hoạt (`switch`) hoặc khôi phục (`rollback`) về phiên bản trước mà không gián đoạn chatbot.
              </p>
            </div>

            <div className="rounded-lg border border-border bg-bg-subtle p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-fg">Ước tính cho toàn bộ phần còn lại</h3>
                <StoreButton variant="secondary" disabled={reindexing || switchingIndex}
                  onClick={() => setEstimateRevision((n) => n + 1)}>Tính lại</StoreButton>
              </div>
              <div aria-live="polite" className="mt-2 text-body-sm text-fg-muted">
                {preview?.data ? (
                  <>
                    <p className="text-lg font-semibold tabular-nums text-fg">
                      {preview.data.estimated_tokens.toLocaleString("vi-VN")} token đầu vào ước tính
                    </p>
                    <p>{preview.data.documents} tài liệu, {preview.data.chunks} đoạn. Tái sử dụng {preview.data.reused} đoạn,
                      cần tạo {preview.data.to_embed} vector mới.</p>
                    <p>Ước tính theo độ dài văn bản, gồm tiêu đề. Số token thực tế có thể khác.</p>
                  </>
                ) : preview?.error ? <p role="alert">{preview.error}</p> : "Đang tính số token…"}
              </div>
            </div>
            {reindexError ? (
              <p role="alert" className="rounded-lg bg-danger-50 p-3 text-body-sm text-danger-600">
                {reindexError}
              </p>
            ) : null}

            {reindexResult ? (
              <div
                role="status"
                className={cn(
                  "flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-body-sm",
                  reindexResult.ready
                    ? "border-success-600/30 bg-success-50 text-success-600"
                    : "border-brand-200 bg-brand-50 text-brand-900",
                )}
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 aria-hidden className="size-4 shrink-0" />
                  <span>
                    Phiên bản ứng viên <strong>v{reindexResult.version}</strong> · Đã xử lý{" "}
                    <strong>{reindexResult.processed}</strong> tài liệu · Trạng thái:{" "}
                    <strong>{reindexResult.ready ? "Sẵn sàng kích hoạt" : "Còn tài liệu chờ"}</strong>
                  </span>
                </div>
              </div>
            ) : null}

            {activeVersion !== null ? (
              <div className="rounded-xl border border-border bg-bg-subtle px-4 py-3 text-body-sm text-navy-900">
                Phiên bản chỉ mục đang hoạt động hiện tại:{" "}
                <strong className="font-mono text-brand-700">v{activeVersion}</strong>
              </div>
            ) : null}

            <div className="grid gap-4 rounded-xl border border-border bg-bg-subtle/60 p-4 sm:grid-cols-[160px_1fr] sm:items-end">
              <StoreField label="Số tài liệu / lô (1–100)" htmlFor="rag-reindex-limit">
                <input
                  id="rag-reindex-limit"
                  type="number"
                  min="1"
                  max="100"
                  value={reindexLimit}
                  disabled={reindexing}
                  onChange={(e) => setReindexLimit(e.target.value)}
                  className={cn(storeInputClasses, "h-10 tabular-nums")}
                />
              </StoreField>
              <div className="flex flex-wrap gap-2">
                <StoreButton
                  variant="secondary"
                  loading={reindexing}
                  disabled={!preview?.data || reindexing || switchingIndex}
                  onClick={() => void runReindex(false)}
                >
                  <Play aria-hidden className="size-4" />
                  Chạy 1 lô (Reindex)
                </StoreButton>
                <StoreButton
                  variant="primary"
                  loading={reindexing}
                  disabled={!preview?.data || reindexing || switchingIndex}
                  onClick={() => void runReindex(true)}
                >
                  <RefreshCw aria-hidden className="size-4" />
                  Xây đến khi sẵn sàng
                </StoreButton>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <p className="text-caption text-fg-muted">
                Chỉ kích hoạt khi chỉ mục ứng viên đã sẵn sàng. Có thể quay về bản trước bất kỳ lúc nào.
              </p>
              <div className="flex flex-wrap gap-2">
                <StoreButton
                  variant="secondary"
                  loading={switchingIndex}
                  disabled={reindexing || switchingIndex}
                  onClick={() => void handleSwitchOrRollback(true)}
                >
                  <RotateCcw aria-hidden className="size-4" />
                  Khôi phục bản trước (Rollback)
                </StoreButton>
                <StoreButton
                  variant="primary"
                  loading={switchingIndex}
                  disabled={reindexing || switchingIndex}
                  onClick={() => void handleSwitchOrRollback(false)}
                >
                  <ArrowLeftRight aria-hidden className="size-4" />
                  Kích hoạt bản mới (Switch)
                </StoreButton>
              </div>
            </div>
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
