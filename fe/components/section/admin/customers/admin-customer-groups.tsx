"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, Pencil, Plus, Trash2, UsersRound } from "lucide-react";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  createCustomerGroup,
  deleteCustomerGroup,
  updateCustomerGroup,
  type AdminCustomerGroup,
} from "@/lib/api/admin-commerce";

type EditorState =
  | { mode: "create" }
  | { mode: "edit"; group: AdminCustomerGroup }
  | null;

export function AdminCustomerGroupsManager({
  groups,
  loading,
  error,
  onReload,
}: {
  groups: AdminCustomerGroup[];
  loading: boolean;
  error: string;
  onReload: () => void;
}) {
  const [editor, setEditor] = useState<EditorState>(null);
  const [name, setName] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AdminCustomerGroup | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  function openCreate() {
    setName("");
    setFormError("");
    setEditor({ mode: "create" });
  }

  function openEdit(group: AdminCustomerGroup) {
    setName(group.name);
    setFormError("");
    setEditor({ mode: "edit", group });
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || saving) return;
    const cleanName = name.trim();
    if (!cleanName || cleanName.length > 120) {
      setFormError("Nhập tên nhóm từ 1 đến 120 ký tự.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      if (editor.mode === "create") {
        await createCustomerGroup(cleanName);
        toast.success(`Đã tạo nhóm khách hàng “${cleanName}”.`);
      } else {
        await updateCustomerGroup(editor.group.id, cleanName);
        toast.success(`Đã đổi tên nhóm thành “${cleanName}”.`);
      }
      setEditor(null);
      onReload();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Không thể lưu nhóm khách hàng.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteCustomerGroup(deleteTarget.id);
      toast.success(`Đã xóa nhóm “${deleteTarget.name}”.`);
      setDeleteTarget(null);
      onReload();
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : "Không thể xóa nhóm khách hàng.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section
      aria-label="Quản lý nhóm khách hàng"
      className="min-w-0 overflow-hidden rounded-xl border border-border bg-bg shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
        <div>
          <h2 className="text-body font-semibold text-navy-900">
            Nhóm khách hàng ({groups.length})
          </h2>
          <p className="text-caption text-fg-muted">
            Phân loại khách hàng theo câu lạc bộ, doanh nghiệp hoặc chiến dịch chăm sóc riêng.
          </p>
        </div>
        <StoreButton size="sm" onClick={openCreate}>
          <Plus aria-hidden className="size-4" />
          Tạo nhóm mới
        </StoreButton>
      </div>

      {loading ? (
        <div role="status" className="space-y-3 p-4">
          <span className="sr-only">Đang tải nhóm khách hàng…</span>
          <StoreSkeleton className="h-12 w-full" />
          <StoreSkeleton className="h-12 w-full" />
        </div>
      ) : error ? (
        <div role="alert" className="p-5">
          <EmptyState
            icon={<AlertCircle aria-hidden className="size-8 text-warning-600" />}
            title="Không tải được danh sách nhóm khách hàng"
            description={error}
          >
            <StoreButton variant="secondary" onClick={onReload}>
              Thử lại
            </StoreButton>
          </EmptyState>
        </div>
      ) : groups.length === 0 ? (
        <div className="p-5">
          <EmptyState
            icon={<UsersRound aria-hidden className="size-8 text-fg-muted" />}
            title="Chưa có nhóm khách hàng nào"
            description="Tạo nhóm đầu tiên (VD: Câu lạc bộ địa hình, Khách doanh nghiệp) để gán cho khách."
          >
            <StoreButton variant="secondary" onClick={openCreate}>
              <Plus aria-hidden className="size-4" />
              Tạo nhóm đầu tiên
            </StoreButton>
          </EmptyState>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {groups.map((group) => (
            <li
              key={group.id}
              className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-bg-subtle/60"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-navy-900">{group.name}</p>
                <p className="font-mono text-caption text-fg-muted">ID #{group.id}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <StoreButton
                  variant="ghost"
                  className="size-9 px-0"
                  aria-label={`Sửa nhóm ${group.name}`}
                  onClick={() => openEdit(group)}
                >
                  <Pencil aria-hidden className="size-4" />
                </StoreButton>
                <StoreButton
                  variant="ghost"
                  className="size-9 px-0 text-danger-600 hover:bg-danger-50 hover:text-danger-600"
                  aria-label={`Xóa nhóm ${group.name}`}
                  onClick={() => {
                    setDeleteError("");
                    setDeleteTarget(group);
                  }}
                >
                  <Trash2 aria-hidden className="size-4" />
                </StoreButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={editor !== null}
        onOpenChange={(open) => {
          if (!open && !saving) setEditor(null);
        }}
      >
        <DialogContent showCloseButton={!saving} className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="text-h3 text-navy-900">
              {editor?.mode === "edit" ? "Đổi tên nhóm khách hàng" : "Tạo nhóm khách hàng"}
            </DialogTitle>
            <DialogDescription>
              Tên nhóm sẽ xuất hiện trong bộ lọc và ô gán nhóm cho từng khách hàng.
            </DialogDescription>
          </DialogHeader>
          <form noValidate onSubmit={handleSave} className="space-y-4">
            {formError ? (
              <p role="alert" className="rounded-lg bg-danger-50 p-3 text-body-sm text-danger-600">
                {formError}
              </p>
            ) : null}
            <StoreField label="Tên nhóm" htmlFor="cg-group-name" required>
              <input
                id="cg-group-name"
                required
                maxLength={120}
                disabled={saving}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (formError) setFormError("");
                }}
                placeholder="VD: Câu lạc bộ Gravel TP.HCM"
                className={storeInputClasses}
              />
            </StoreField>
            <div className="flex justify-end gap-2 pt-2">
              <StoreButton
                type="button"
                variant="secondary"
                disabled={saving}
                onClick={() => setEditor(null)}
              >
                Hủy
              </StoreButton>
              <StoreButton type="submit" loading={saving}>
                {editor?.mode === "edit" ? "Lưu thay đổi" : "Tạo nhóm"}
              </StoreButton>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent className="max-w-md rounded-xl border border-border bg-bg p-6 text-fg">
          <AlertDialogHeader className="text-left sm:place-items-start">
            <AlertDialogTitle className="text-h3 text-navy-900">
              Xóa nhóm “{deleteTarget?.name}”?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-body-sm text-fg-muted">
              Nhóm đang có khách hàng được gán có thể bị hệ thống từ chối xóa hoặc gỡ liên kết theo quy tắc máy chủ.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError ? (
            <p role="alert" className="rounded-lg bg-danger-50 p-3 text-body-sm text-danger-600">
              {deleteError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <StoreButton
              variant="secondary"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Hủy
            </StoreButton>
            <StoreButton variant="danger" loading={deleting} onClick={() => void confirmDelete()}>
              Xóa nhóm
            </StoreButton>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
