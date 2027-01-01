"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, RefreshCw, Send, StickyNote } from "lucide-react";
import { toast } from "sonner";
import { StoreButton, StoreSkeleton, storeInputClasses } from "@/components/storefront";
import { ApiRequestError } from "@/lib/api";
import {
  addCustomerNote,
  addOrderNote,
  listCustomerNotes,
  listOrderNotes,
  type AdminNoteInfo,
} from "@/lib/api/admin-commerce";
import { cn } from "@/lib/utils";

const noteDateFormat = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

type ServerNoteEntity = "order" | "customer";

export function AdminNotesPanel({
  entity,
  entityId,
  title = "Ghi chú nội bộ",
  placeholder = "Thêm ghi chú xử lý nội bộ cho đội vận hành…",
  className,
}: {
  entity: ServerNoteEntity;
  entityId: string | number;
  title?: string;
  placeholder?: string;
  className?: string;
}) {
  const [notes, setNotes] = useState<AdminNoteInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const [input, setInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setLoadError("");
      try {
        const items =
          entity === "order"
            ? await listOrderNotes(String(entityId), controller.signal)
            : await listCustomerNotes(Number(entityId), controller.signal);
        if (!controller.signal.aborted) setNotes(items);
      } catch (cause) {
        if (controller.signal.aborted) return;
        const msg =
          cause instanceof ApiRequestError && [404, 405, 501].includes(cause.status)
            ? "Endpoint ghi chú nội bộ chưa sẵn sàng trên máy chủ hiện tại."
            : cause instanceof Error
              ? cause.message
              : "Không tải được ghi chú nội bộ.";
        setLoadError(msg);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [entity, entityId, attempt]);

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = input.trim();
    if (!body || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      const created =
        entity === "order"
          ? await addOrderNote(String(entityId), body)
          : await addCustomerNote(Number(entityId), body);
      setNotes((prev) => [created, ...prev]);
      setInput("");
      toast.success("Đã lưu ghi chú nội bộ.");
    } catch (cause) {
      const msg =
        cause instanceof Error ? cause.message : "Không thể lưu ghi chú nội bộ.";
      setSaveError(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      aria-label={title}
      className={cn(
        "min-w-0 space-y-3 rounded-xl border border-border bg-bg p-4 shadow-2xs sm:p-5",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex min-w-0 items-center gap-2 text-body font-semibold text-navy-900">
          <StickyNote aria-hidden className="size-4 shrink-0 text-brand-600" />
          <span className="truncate">{title}</span>
          {!loading && !loadError ? (
            <span className="shrink-0 rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-navy-700">
              {notes.length}
            </span>
          ) : null}
        </h2>
        <button
          type="button"
          aria-label="Tải lại ghi chú"
          disabled={loading}
          onClick={() => setAttempt((n) => n + 1)}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg disabled:opacity-50"
        >
          <RefreshCw aria-hidden className={cn("size-3.5", loading && "animate-spin")} />
        </button>
      </div>

      <form onSubmit={handleAdd} className="space-y-2">
        <textarea
          rows={3}
          maxLength={4000}
          value={input}
          disabled={saving}
          onChange={(e) => {
            setInput(e.target.value);
            if (saveError) setSaveError("");
          }}
          placeholder={placeholder}
          aria-label={title}
          className={cn(storeInputClasses, "h-auto py-2 text-body-sm")}
        />
        {saveError ? (
          <p role="alert" className="text-caption text-danger-600">
            {saveError}
          </p>
        ) : null}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-fg-muted tabular-nums">
            {input.trim().length}/4000 ký tự · Lưu trên máy chủ
          </span>
          <StoreButton
            type="submit"
            variant="secondary"
            size="sm"
            loading={saving}
            disabled={!input.trim() || saving}
          >
            <Send aria-hidden className="size-3.5" />
            Thêm ghi chú
          </StoreButton>
        </div>
      </form>

      {loading ? (
        <div role="status" className="space-y-2 border-t border-border pt-3">
          <span className="sr-only">Đang tải ghi chú…</span>
          <StoreSkeleton className="h-14 w-full rounded-lg" />
          <StoreSkeleton className="h-14 w-full rounded-lg" />
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-warning-50 p-3 text-caption text-warning-600"
        >
          <span className="flex items-center gap-1.5">
            <AlertCircle aria-hidden className="size-3.5 shrink-0" />
            {loadError}
          </span>
          <StoreButton variant="ghost" size="sm" onClick={() => setAttempt((n) => n + 1)}>
            Thử lại
          </StoreButton>
        </div>
      ) : notes.length > 0 ? (
        <ul className="max-h-72 space-y-2 overflow-y-auto border-t border-border pt-3">
          {notes.map((entry) => (
            <li key={entry.id} className="rounded-lg bg-bg-subtle p-3 text-caption">
              <p className="whitespace-pre-wrap wrap-anywhere text-fg">{entry.body}</p>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-fg-muted">
                <span className="font-medium">Quản trị #{entry.admin_id}</span>
                <time dateTime={entry.created_at}>
                  {noteDateFormat.format(new Date(entry.created_at))}
                </time>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t border-border pt-3 text-caption text-fg-muted">
          Chưa có ghi chú nội bộ nào trên hệ thống.
        </p>
      )}
    </section>
  );
}
