"use client";

import { useEffect, useState, type FormEvent } from "react";
import { StickyNote, Trash2 } from "lucide-react";
import { StoreButton, storeInputClasses } from "@/components/storefront";
import {
  appendAdminNote,
  deleteAdminNote,
  readAdminNotes,
  type AdminNoteEntity,
  type AdminNoteEntry,
} from "@/lib/admin-notes";
import { cn } from "@/lib/utils";

const noteDateFormat = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function AdminNotesPanel({
  entity,
  entityId,
  title = "Ghi chú nội bộ",
  placeholder = "Thêm ghi chú xử lý nội bộ cho đội vận hành…",
  className,
}: {
  entity: AdminNoteEntity;
  entityId: string | number;
  title?: string;
  placeholder?: string;
  className?: string;
}) {
  const [notes, setNotes] = useState<AdminNoteEntry[]>([]);
  const [input, setInput] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setNotes(readAdminNotes(entity, entityId));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [entity, entityId]);

  function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!input.trim()) return;
    setNotes(appendAdminNote(entity, entityId, input));
    setInput("");
  }

  function handleDelete(id: string) {
    setNotes(deleteAdminNote(entity, entityId, id));
  }

  return (
    <section
      aria-label={title}
      className={cn("min-w-0 space-y-3 rounded-xl border border-border bg-bg p-4 sm:p-5", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-body font-semibold text-navy-900">
          <StickyNote aria-hidden className="size-4 text-brand-600" />
          {title}
        </h2>
        <span className="rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-medium text-navy-700">
          Lưu cục bộ
        </span>
      </div>

      <form onSubmit={handleAdd} className="space-y-2">
        <textarea
          rows={2}
          maxLength={500}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={placeholder}
          aria-label={title}
          className={cn(storeInputClasses, "h-auto py-2 text-body-sm")}
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-fg-muted">
            Lưu tạm trên trình duyệt (chưa có API ghi chú backend).
          </span>
          <StoreButton type="submit" variant="secondary" size="sm" disabled={!input.trim()}>
            Lưu ghi chú
          </StoreButton>
        </div>
      </form>

      {notes.length > 0 ? (
        <ul className="max-h-60 space-y-2 overflow-y-auto border-t border-border pt-3">
          {notes.map((entry) => (
            <li
              key={entry.id}
              className="flex items-start justify-between gap-2 rounded-lg bg-bg-subtle p-2.5 text-caption"
            >
              <div className="min-w-0 flex-1 space-y-1">
                {entry.meta ? (
                  <p className="font-mono text-[11px] font-semibold text-brand-700">{entry.meta}</p>
                ) : null}
                <p className="whitespace-pre-wrap wrap-anywhere text-fg">{entry.text}</p>
                <time className="block text-[11px] text-fg-muted" dateTime={entry.createdAt}>
                  {noteDateFormat.format(new Date(entry.createdAt))}
                </time>
              </div>
              <button
                type="button"
                aria-label="Xóa ghi chú"
                onClick={() => handleDelete(entry.id)}
                className="grid size-7 shrink-0 place-items-center rounded text-fg-muted hover:bg-danger-50 hover:text-danger-600"
              >
                <Trash2 aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-caption text-fg-muted">Chưa có ghi chú nội bộ nào.</p>
      )}
    </section>
  );
}
