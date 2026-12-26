"use client";

import { useEffect, useState, type FormEvent } from "react";
import { RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, StoreButton, StoreField, StoreSkeleton, storeInputClasses } from "@/components/storefront";
import {
  AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  createRagDocument, deleteRagDocument, listRagChunks, listRagDocuments, syncRagCatalog,
  type RagChunk, type RagDocument, type RagSourceType,
} from "@/lib/api/rag";
import { cn } from "@/lib/utils";

const errorText = (error: unknown) => (error instanceof Error ? error.message : "Yêu cầu thất bại. Hãy thử lại.");

export function AdminRag() {
  const [documents, setDocuments] = useState<RagDocument[]>();
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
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

  const replaces = documents?.some((item) => item.title === title.trim());

  useEffect(() => {
    let active = true;
    listRagDocuments()
      .then((items) => { if (active) { setDocuments(items); setLoadError(""); } })
      .catch((error) => { if (active) setLoadError(errorText(error)); });
    return () => { active = false; };
  }, [reload]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setFormError("");
    setSaving(true);
    try {
      const saved = await createRagDocument({ title: title.trim(), source_type: sourceType, content });
      setDocuments((items) => [saved, ...(items ?? []).filter((item) => item.title !== saved.title)]);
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
      toast.success(`Đồng bộ xong: ${updated} cập nhật, ${unchanged} không đổi, ${removed} đã gỡ.`);
    } catch (error) {
      setSyncError(errorText(error));
    } finally {
      setSyncing(false);
      // Products synced before a failure are already saved.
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

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-h1 text-navy-900">Tài liệu chatbot</h1>
          <p className="max-w-2xl text-body-sm text-fg-muted">
            Bấm đồng bộ sau khi thêm, sửa hoặc ẩn sản phẩm. Giá và tồn kho luôn lấy trực tiếp từ cửa hàng, không cần đồng bộ.
          </p>
        </div>
        <StoreButton loading={syncing} onClick={() => void sync()}>
          {!syncing && <RefreshCw aria-hidden="true" />} {syncing ? "Đang đồng bộ…" : "Đồng bộ sản phẩm"}
        </StoreButton>
      </div>
      {syncError && (
        <p role="alert" className="rounded-md bg-danger-50 p-3 text-body-sm text-danger-600">
          {syncError} Phần đã đồng bộ được giữ lại, bấm lại để làm tiếp.
        </p>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <form onSubmit={save} className="min-w-0 space-y-4 rounded-lg border border-navy-100 bg-bg p-4 sm:p-6">
          <h2 className="text-h3 text-navy-900">Nạp tài liệu</h2>
          <StoreField label="Tên tài liệu" htmlFor="rag-title" required hintId="rag-title-hint"
            hint={replaces ? "Tên này đã có. Nạp sẽ thay nội dung cũ." : "Nạp lại cùng tên sẽ thay nội dung cũ."}>
            <input id="rag-title" required maxLength={200} value={title} disabled={saving} aria-describedby="rag-title-hint"
              onChange={(event) => setTitle(event.target.value)} placeholder="Ví dụ: Bảng size Trail X1" className={storeInputClasses} />
          </StoreField>
          <StoreField label="Định dạng" htmlFor="rag-type">
            <select id="rag-type" value={sourceType} disabled={saving} className={storeInputClasses}
              onChange={(event) => setSourceType(event.target.value as RagSourceType)}>
              <option value="text">Văn bản</option>
              <option value="json">JSON</option>
            </select>
          </StoreField>
          <StoreField label="Nội dung" htmlFor="rag-content" required hintId="rag-content-hint"
            hint="Ghi đúng tên sản phẩm hoặc SKU để chatbot gắn được thẻ sản phẩm.">
            <textarea id="rag-content" required maxLength={100000} rows={10} value={content} disabled={saving}
              aria-describedby="rag-content-hint" onChange={(event) => setContent(event.target.value)}
              placeholder={sourceType === "text" ? "Dán nội dung tài liệu…" : '[{"name": "Trail X1", "size": "M"}]'}
              className={cn(storeInputClasses, "h-auto py-2", sourceType === "json" && "font-mono text-body-sm")} />
          </StoreField>
          {formError && <p role="alert" className="text-body-sm text-danger-600">{formError}</p>}
          <StoreButton type="submit" loading={saving} disabled={!title.trim() || !content.trim()}>
            {saving ? "Đang nạp…" : replaces ? "Thay tài liệu" : "Nạp tài liệu"}
          </StoreButton>
        </form>

        <section aria-label="Danh sách tài liệu" className="min-w-0 rounded-lg border border-navy-100 bg-bg p-4 sm:p-6">
          <h2 className="text-h3 text-navy-900">Đã nạp {documents ? `(${documents.length})` : ""}</h2>
          {loadError ? (
            <div role="alert">
              <EmptyState title="Không tải được tài liệu" description={loadError}>
                <StoreButton variant="secondary" onClick={() => setReload((value) => value + 1)}>Thử lại</StoreButton>
              </EmptyState>
            </div>
          ) : !documents ? (
            <div role="status" className="mt-4 space-y-3"><span className="sr-only">Đang tải tài liệu…</span>
              <StoreSkeleton className="h-11 w-full" /><StoreSkeleton className="h-11 w-full" /></div>
          ) : !documents.length ? (
            <EmptyState title="Chưa có tài liệu" description="Nạp tài liệu đầu tiên để chatbot trả lời được khách." />
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {documents.map((item) => (
                <li key={item.id} className="flex items-start gap-2 py-2">
                  <DocumentChunks document={item} />
                  <StoreButton variant="ghost" aria-label={`Xóa ${item.title}`} className="w-11 px-0 text-danger-600 hover:bg-danger-50 hover:text-danger-600"
                    onClick={() => { setDeleteError(""); setTarget(item); }}>
                    <Trash2 aria-hidden="true" />
                  </StoreButton>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <AlertDialog open={target !== null} onOpenChange={(open) => { if (!open && !deleting) setTarget(null); }}>
        <AlertDialogContent className="max-w-md rounded-lg border border-border bg-bg p-6 text-fg sm:max-w-md">
          <AlertDialogHeader className="text-left sm:place-items-start">
            <AlertDialogTitle className="text-h3 text-navy-900">Xóa {target ? `"${target.title}"` : "tài liệu"}?</AlertDialogTitle>
            <AlertDialogDescription className="text-body-sm text-fg-muted">
              Chatbot sẽ không dùng nội dung này nữa. Không thể hoàn tác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && <p role="alert" className="text-body-sm text-danger-600">{deleteError}</p>}
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <StoreButton variant="secondary" disabled={deleting} onClick={() => setTarget(null)}>Hủy</StoreButton>
            <StoreButton variant="danger" loading={deleting} onClick={() => void confirmDelete()}>Xóa tài liệu</StoreButton>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function DocumentChunks({ document }: { document: RagDocument }) {
  const [chunks, setChunks] = useState<RagChunk[]>();
  const [error, setError] = useState("");

  return (
    <details className="min-w-0 flex-1" onToggle={async (event) => {
      if (!event.currentTarget.open || chunks) return;
      setError("");
      try {
        setChunks(await listRagChunks(document.id));
      } catch (reason) {
        setError(errorText(reason));
      }
    }}>
      <summary className="min-h-11 cursor-pointer py-2.5 text-body-sm font-semibold wrap-anywhere text-fg">
        {document.title}
        <span className="ml-2 text-caption font-normal text-fg-muted">
          {{ catalog: "Sản phẩm", json: "JSON", text: "Văn bản" }[document.source_type]} · {document.chunk_count} đoạn
        </span>
      </summary>
      {error ? <p role="alert" className="text-body-sm text-danger-600">{error}</p>
        : !chunks ? <p role="status" className="text-body-sm text-fg-muted">Đang tải…</p>
        : <ol className="max-h-80 space-y-2 overflow-y-auto pb-2">
          {chunks.map((chunk) => (
            <li key={chunk.chunk_index} className="rounded-md bg-bg-subtle p-3 text-caption wrap-anywhere whitespace-pre-wrap text-fg">
              <b>#{chunk.chunk_index + 1}</b> {chunk.content}
            </li>
          ))}
        </ol>}
    </details>
  );
}
