export type AdminNoteEntity = "order" | "customer" | "inventory";

export type AdminNoteEntry = {
  id: string;
  text: string;
  createdAt: string;
  meta?: string;
};

const STORAGE_PREFIX = "cyclego-admin-notes:v1:";

export function adminNoteStorageKey(entity: AdminNoteEntity, entityId: string | number): string {
  return `${STORAGE_PREFIX}${entity}:${String(entityId)}`;
}

export function parseAdminNotes(raw: string | null): AdminNoteEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is AdminNoteEntry =>
        Boolean(
          item &&
            typeof item === "object" &&
            typeof (item as AdminNoteEntry).id === "string" &&
            typeof (item as AdminNoteEntry).text === "string" &&
            typeof (item as AdminNoteEntry).createdAt === "string",
        ),
    );
  } catch {
    return [];
  }
}

export function readAdminNotes(entity: AdminNoteEntity, entityId: string | number): AdminNoteEntry[] {
  if (typeof window === "undefined") return [];
  try {
    return parseAdminNotes(window.localStorage.getItem(adminNoteStorageKey(entity, entityId)));
  } catch {
    return [];
  }
}

export function appendAdminNote(
  entity: AdminNoteEntity,
  entityId: string | number,
  text: string,
  meta?: string,
): AdminNoteEntry[] {
  const clean = text.trim();
  if (!clean) return readAdminNotes(entity, entityId);
  const existing = readAdminNotes(entity, entityId);
  const entry: AdminNoteEntry = {
    id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text: clean,
    createdAt: new Date().toISOString(),
    ...(meta?.trim() ? { meta: meta.trim() } : {}),
  };
  const next = [entry, ...existing].slice(0, 50);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(adminNoteStorageKey(entity, entityId), JSON.stringify(next));
    } catch {
      // Storage quota or private mode: still return updated in-memory list.
    }
  }
  return next;
}

export function deleteAdminNote(
  entity: AdminNoteEntity,
  entityId: string | number,
  noteId: string,
): AdminNoteEntry[] {
  const next = readAdminNotes(entity, entityId).filter((item) => item.id !== noteId);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(adminNoteStorageKey(entity, entityId), JSON.stringify(next));
    } catch {
      // Ignore storage write errors.
    }
  }
  return next;
}
