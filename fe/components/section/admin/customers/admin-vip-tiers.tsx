"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Award, Pencil, Plus, Trash2 } from "lucide-react";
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
import { ApiRequestError } from "@/lib/api";
import {
  createVipTier,
  deleteVipTier,
  listVipTiers,
  updateVipTier,
  type AdminVipTierRecord,
} from "@/lib/api/admin-commerce";
import { formatVnd } from "@/lib/format";
import { cn } from "@/lib/utils";

type EditorState = { mode: "create" } | { mode: "edit"; tier: AdminVipTierRecord } | null;

export function AdminVipTiersManager({ onChanged }: { onChanged?: () => void } = {}) {
  const [tiers, setTiers] = useState<AdminVipTierRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const [editor, setEditor] = useState<EditorState>(null);
  const [code, setCode] = useState("");
  const [minSpend, setMinSpend] = useState("0");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AdminVipTierRecord | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const items = await listVipTiers(controller.signal);
        if (!controller.signal.aborted) setTiers(items);
      } catch (cause) {
        if (controller.signal.aborted) return;
        setError(
          cause instanceof ApiRequestError && [404, 405, 501].includes(cause.status)
            ? "Endpoint /admin/vip-tiers chưa sẵn sàng trên máy chủ hiện tại."
            : cause instanceof Error
              ? cause.message
              : "Không tải được danh sách hạng VIP.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  function openCreate() {
    setCode("");
    setMinSpend("5000000");
    setFormError("");
    setEditor({ mode: "create" });
  }

  function openEdit(tier: AdminVipTierRecord) {
    setCode(tier.code);
    setMinSpend(String(tier.min_completed_spend_minor));
    setFormError("");
    setEditor({ mode: "edit", tier });
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || saving) return;
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode || cleanCode.length > 64) {
      setFormError("Nhập mã hạng VIP từ 1 đến 64 ký tự (VD: SILVER, GOLD, DIAMOND).");
      return;
    }
    if (!/^\d+$/.test(minSpend.trim()) || !Number.isSafeInteger(Number(minSpend.trim()))) {
      setFormError("Ngưỡng chi tiêu phải là số nguyên VND ≥ 0.");
      return;
    }

    const payload = {
      code: cleanCode,
      min_completed_spend_minor: Number(minSpend.trim()),
    };

    setSaving(true);
    setFormError("");
    try {
      if (editor.mode === "create") {
        await createVipTier(payload);
        toast.success(`Đã tạo hạng VIP “${cleanCode}”.`);
      } else {
        await updateVipTier(editor.tier.id, payload);
        toast.success(`Đã cập nhật hạng VIP “${cleanCode}”.`);
      }
      setEditor(null);
      setAttempt((n) => n + 1);
      onChanged?.();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Không thể lưu hạng VIP.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteVipTier(deleteTarget.id);
      toast.success(`Đã xóa hạng VIP “${deleteTarget.code}”.`);
      setDeleteTarget(null);
      setAttempt((n) => n + 1);
      onChanged?.();
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : "Không thể xóa hạng VIP.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section
      aria-label="Quản lý hạng VIP"
      className="min-w-0 overflow-hidden rounded-xl border border-border bg-bg shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
        <div>
          <h2 className="text-body font-semibold text-navy-900">
            Cấu hình hạng VIP ({tiers.length})
          </h2>
          <p className="text-caption text-fg-muted">
            Khách hàng tự động lên hạng khi tổng chi tiêu đơn đã hoàn tất đạt ngưỡng quy định.
          </p>
        </div>
        <StoreButton size="sm" onClick={openCreate}>
          <Plus aria-hidden className="size-4" />
          Thêm hạng VIP
        </StoreButton>
      </div>

      {loading ? (
        <div role="status" className="space-y-3 p-4">
          <span className="sr-only">Đang tải danh sách hạng VIP…</span>
          <StoreSkeleton className="h-12 w-full" />
          <StoreSkeleton className="h-12 w-full" />
        </div>
      ) : error ? (
        <div role="alert" className="p-5">
          <EmptyState
            icon={<AlertCircle aria-hidden className="size-8 text-warning-600" />}
            title="Không tải được cấu hình hạng VIP"
            description={error}
          >
            <StoreButton variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
              Thử lại
            </StoreButton>
          </EmptyState>
        </div>
      ) : tiers.length === 0 ? (
        <div className="p-5">
          <EmptyState
            icon={<Award aria-hidden className="size-8 text-fg-muted" />}
            title="Chưa có hạng VIP nào"
            description="Tạo hạng VIP đầu tiên để phân cấp khách hàng theo tổng chi tiêu đơn hoàn tất."
          >
            <StoreButton variant="secondary" onClick={openCreate}>
              <Plus aria-hidden className="size-4" />
              Tạo hạng VIP đầu tiên
            </StoreButton>
          </EmptyState>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-body-sm">
            <thead className="border-b border-border bg-bg-subtle text-caption text-fg-muted">
              <tr className="h-11">
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  Mã hạng VIP
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                  Ngưỡng chi tiêu hoàn tất tối thiểu
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {tiers.map((tier) => (
                <tr key={tier.id} className="h-12 transition-colors hover:bg-bg-subtle/60">
                  <th scope="row" className="px-4 py-2.5 text-left">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-0.5 font-mono text-caption font-semibold text-brand-900">
                      <Award aria-hidden className="size-3.5" />
                      {tier.code}
                    </span>
                  </th>
                  <td className="px-4 py-2.5 text-right font-semibold text-navy-900 tabular-nums">
                    {formatVnd(tier.min_completed_spend_minor)}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <div className="flex justify-end gap-1">
                      <StoreButton
                        variant="ghost"
                        className="size-9 px-0"
                        aria-label={`Sửa hạng VIP ${tier.code}`}
                        onClick={() => openEdit(tier)}
                      >
                        <Pencil aria-hidden className="size-4" />
                      </StoreButton>
                      <StoreButton
                        variant="ghost"
                        className="size-9 px-0 text-danger-600 hover:bg-danger-50 hover:text-danger-600"
                        aria-label={`Xóa hạng VIP ${tier.code}`}
                        onClick={() => {
                          setDeleteError("");
                          setDeleteTarget(tier);
                        }}
                      >
                        <Trash2 aria-hidden className="size-4" />
                      </StoreButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
              {editor?.mode === "edit" ? "Chỉnh sửa hạng VIP" : "Tạo hạng VIP mới"}
            </DialogTitle>
            <DialogDescription>
              Đặt mã hạng và ngưỡng chi tiêu hoàn tất tối thiểu (VND).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            {formError ? (
              <p role="alert" className="rounded-lg bg-danger-50 p-3 text-body-sm text-danger-600">
                {formError}
              </p>
            ) : null}
            <StoreField
              label="Mã hạng VIP"
              htmlFor="vip-tier-code"
              required
              hint="Nên dùng chữ in hoa không dấu, ví dụ: SILVER, GOLD, PLATINUM."
            >
              <input
                id="vip-tier-code"
                required
                maxLength={64}
                disabled={saving}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="GOLD"
                className={cn(storeInputClasses, "font-mono uppercase")}
              />
            </StoreField>
            <StoreField
              label="Ngưỡng chi tiêu hoàn tất (VND)"
              htmlFor="vip-tier-spend"
              required
              hint={
                /^\d+$/.test(minSpend.trim())
                  ? `Tương đương: ${formatVnd(Number(minSpend.trim()))}`
                  : "Nhập số nguyên VND ≥ 0."
              }
            >
              <input
                id="vip-tier-spend"
                type="number"
                min="0"
                step="100000"
                inputMode="numeric"
                required
                disabled={saving}
                value={minSpend}
                onChange={(e) => setMinSpend(e.target.value)}
                className={cn(storeInputClasses, "tabular-nums")}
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
                {editor?.mode === "edit" ? "Lưu thay đổi" : "Tạo hạng VIP"}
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
              Xóa hạng VIP “{deleteTarget?.code}”?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-body-sm text-fg-muted">
              Hạng VIP đang được liên kết trong ưu đãi hoặc dữ liệu khác sẽ bị từ chối xóa để đảm bảo toàn vẹn.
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
              Xóa hạng VIP
            </StoreButton>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
