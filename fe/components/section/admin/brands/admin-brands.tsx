"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Pencil,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  EmptyState,
  StoreButton,
  StoreField,
  StoreSkeleton,
  storeButtonVariants,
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
  buildBrandCreatePayload,
  buildBrandUpdatePayload,
  extractBrandApiError,
  formatBrandProductCount,
  getBrandDeleteState,
  slugifyBrandName,
  validateBrandDraft,
  type AdminBrand,
  type BrandDraft,
  type BrandFieldErrors,
} from "@/lib/admin-brand";
import {
  createAdminBrand,
  deleteAdminBrand,
  listAdminBrands,
  updateAdminBrand,
} from "@/lib/api/admin-brands";
import { cn } from "@/lib/utils";
import { AdminPagination } from "../layout/admin-pagination";

type EditorMode =
  | { kind: "create" }
  | { kind: "edit"; brand: AdminBrand }
  | null;

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; items: AdminBrand[] };

export function AdminBrands() {
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [loadState, setLoadState] = useState<LoadState>({ status: "loading" });

  const [editor, setEditor] = useState<EditorMode>(null);
  const [draft, setDraft] = useState<BrandDraft>({ name: "", slug: "" });
  const [slugTouched, setSlugTouched] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<BrandFieldErrors>({});
  const [formApiError, setFormApiError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AdminBrand | null>(null);
  const [deleteApiError, setDeleteApiError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const isSearching = submittedQuery.length > 0;

  const refresh = useCallback(() => {
    setReloadTick((value) => value + 1);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed === submittedQuery) return;
    const delay = trimmed === "" ? 0 : 250;
    const timer = window.setTimeout(() => {
      setSubmittedQuery(trimmed);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [query, submittedQuery]);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoadState({ status: "loading" });
      try {
        const items = await listAdminBrands(submittedQuery, controller.signal);
        if (controller.signal.aborted) return;
        setLoadState({ status: "ready", items });
      } catch (error) {
        if (controller.signal.aborted) return;
        const { message } = extractBrandApiError(error);
        setLoadState({ status: "error", message });
      }
    }

    void load();
    return () => controller.abort();
  }, [submittedQuery, reloadTick]);

  const visibleItems = loadState.status === "ready" ? loadState.items : [];
  const pageCount = Math.max(1, Math.ceil(visibleItems.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pagedItems = visibleItems.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmittedQuery(query.trim());
    setPage(1);
  }

  function clearSearch() {
    setQuery("");
    setSubmittedQuery("");
    setPage(1);
  }

  function openCreateDialog() {
    setEditor({ kind: "create" });
    setDraft({ name: "", slug: "" });
    setSlugTouched(false);
    setFieldErrors({});
    setFormApiError("");
  }

  function openEditDialog(brand: AdminBrand) {
    setEditor({ kind: "edit", brand });
    setDraft({ name: brand.name, slug: brand.slug });
    setSlugTouched(true);
    setFieldErrors({});
    setFormApiError("");
  }

  function closeEditorDialog() {
    if (saving) return;
    setEditor(null);
    setFieldErrors({});
    setFormApiError("");
  }

  function handleNameChange(nextName: string) {
    const autoSlug = !slugTouched && editor?.kind === "create" ? slugifyBrandName(nextName) : null;
    setDraft((prev) => ({
      name: nextName,
      slug: autoSlug !== null ? autoSlug : prev.slug,
    }));
    if (fieldErrors.name || (autoSlug && fieldErrors.slug)) {
      setFieldErrors((prev) => ({
        ...prev,
        name: undefined,
        slug: autoSlug ? undefined : prev.slug,
      }));
    }
  }

  function handleSlugChange(nextSlug: string) {
    setSlugTouched(true);
    setDraft((prev) => ({ ...prev, slug: nextSlug }));
    if (fieldErrors.slug) {
      setFieldErrors((prev) => ({ ...prev, slug: undefined }));
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || saving) return;

    setFormApiError("");
    const validationErrors = validateBrandDraft(draft);
    if (validationErrors.name || validationErrors.slug) {
      setFieldErrors(validationErrors);
      return;
    }
    setFieldErrors({});

    if (editor.kind === "edit") {
      const updatePayload = buildBrandUpdatePayload(editor.brand, draft);
      if (!updatePayload) {
        setEditor(null);
        return;
      }
      setSaving(true);
      try {
        await updateAdminBrand(editor.brand.id, updatePayload);
        toast.success("Đã cập nhật thương hiệu.");
        setEditor(null);
        refresh();
      } catch (error) {
        const extracted = extractBrandApiError(error);
        setFormApiError(extracted.message);
        if (extracted.fieldErrors.name || extracted.fieldErrors.slug) {
          setFieldErrors(extracted.fieldErrors);
        }
      } finally {
        setSaving(false);
      }
      return;
    }

    setSaving(true);
    try {
      const createPayload = buildBrandCreatePayload(draft);
      await createAdminBrand(createPayload);
      toast.success("Đã tạo thương hiệu mới.");
      setEditor(null);
      refresh();
    } catch (error) {
      const extracted = extractBrandApiError(error);
      setFormApiError(extracted.message);
      if (extracted.fieldErrors.name || extracted.fieldErrors.slug) {
        setFieldErrors(extracted.fieldErrors);
      }
    } finally {
      setSaving(false);
    }
  }

  function requestDelete(brand: AdminBrand) {
    const deleteState = getBrandDeleteState(brand);
    if (!deleteState.canDelete) return;
    setDeleteTarget(brand);
    setDeleteApiError("");
  }

  function closeDeleteDialog() {
    if (deleting) return;
    setDeleteTarget(null);
    setDeleteApiError("");
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteApiError("");
    try {
      await deleteAdminBrand(deleteTarget.id);
      toast.success(`Đã xóa thương hiệu "${deleteTarget.name}".`);
      setDeleteTarget(null);
      refresh();
    } catch (error) {
      const { message } = extractBrandApiError(error);
      setDeleteApiError(message);
      refresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <Link
            href="/admin/products"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-body-sm font-medium text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Về trang sản phẩm
          </Link>
          <h1 className="text-h1 text-navy-900">Quản lý thương hiệu</h1>
          <p className="max-w-2xl text-body-sm text-fg-muted">
            Thêm, chỉnh sửa và xóa thương hiệu cho xe đạp và phụ kiện. Thương hiệu đang có sản phẩm không thể xóa.
          </p>
        </div>

        <StoreButton variant="primary" size="md" onClick={openCreateDialog}>
          <Plus aria-hidden="true" className="size-4" />
          Thêm thương hiệu
        </StoreButton>
      </div>

      <section
        aria-label="Danh sách thương hiệu"
        className="min-w-0 overflow-hidden rounded-[12px] border border-border bg-bg"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5">
          <form
            role="search"
            onSubmit={handleSearchSubmit}
            className="flex w-full items-center gap-2 sm:max-w-md"
          >
            <div className="relative min-w-0 flex-1">
              <label htmlFor="admin-brand-search" className="sr-only">
                Tìm kiếm thương hiệu theo tên hoặc slug
              </label>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
              />
              <input
                id="admin-brand-search"
                type="search"
                maxLength={100}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Tìm theo tên hoặc slug…"
                className={cn(storeInputClasses, "h-9 rounded-[8px] pl-9 pr-10 text-body-sm")}
              />
              {query ? (
                <button
                  type="button"
                  aria-label="Xóa từ khóa tìm kiếm"
                  onClick={clearSearch}
                  className="absolute top-1/2 right-1 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-sm text-fg-muted hover:bg-bg-subtle hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              ) : null}
            </div>
            <StoreButton type="submit" variant="secondary" size="sm" className="h-9 rounded-[8px]">
              Tìm
            </StoreButton>
          </form>

          {loadState.status === "ready" ? (
            <p className="text-body-sm text-fg-muted tabular-nums">
              {isSearching
                ? `${formatBrandProductCount(visibleItems.length)} kết quả phù hợp`
                : `Tổng ${formatBrandProductCount(visibleItems.length)} thương hiệu`}
            </p>
          ) : null}
        </div>

        {loadState.status === "loading" ? (
          <div role="status" aria-live="polite" className="divide-y divide-border p-4">
            <span className="sr-only">Đang tải danh sách thương hiệu…</span>
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="flex min-h-11 items-center justify-between gap-4 py-3">
                <div className="space-y-2">
                  <StoreSkeleton className="h-4 w-36" />
                  <StoreSkeleton className="h-3 w-24 sm:hidden" />
                </div>
                <StoreSkeleton className="hidden h-4 w-28 sm:block" />
                <StoreSkeleton className="h-4 w-12" />
                <div className="flex gap-2">
                  <StoreSkeleton className="size-11 rounded-md" />
                  <StoreSkeleton className="size-11 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {loadState.status === "error" ? (
          <div role="alert" className="p-4 sm:p-6">
            <EmptyState
              icon={<AlertCircle aria-hidden="true" className="size-8 text-danger-600" />}
              title="Không thể tải danh sách thương hiệu"
              description={loadState.message}
            >
              <StoreButton variant="secondary" size="md" onClick={refresh}>
                Thử lại
              </StoreButton>
            </EmptyState>
          </div>
        ) : null}

        {loadState.status === "ready" && !isSearching && visibleItems.length === 0 ? (
          <div className="p-4 sm:p-6">
            <EmptyState
              icon={<Tag aria-hidden="true" className="size-8 text-fg-muted" />}
              title="Chưa có thương hiệu — Thêm thương hiệu đầu tiên"
              description="Thêm thương hiệu để chọn khi đăng sản phẩm và lọc trên cửa hàng."
            >
              <StoreButton variant="secondary" size="md" onClick={openCreateDialog}>
                <Plus aria-hidden="true" className="size-4" />
                Thêm thương hiệu đầu tiên
              </StoreButton>
            </EmptyState>
          </div>
        ) : null}

        {loadState.status === "ready" && isSearching && visibleItems.length === 0 ? (
          <div className="p-4 sm:p-6">
            <EmptyState
              title="Không tìm thấy thương hiệu phù hợp"
              description={`Không có thương hiệu nào khớp với từ khóa "${submittedQuery}".`}
            >
              <StoreButton variant="secondary" size="md" onClick={clearSearch}>
                Xóa bộ lọc
              </StoreButton>
            </EmptyState>
          </div>
        ) : null}

        {loadState.status === "ready" && visibleItems.length > 0 ? (
          <>
          <div className="h-[calc(100dvh-24rem)] overflow-auto">
            <table className="w-full border-collapse text-left text-body-sm">
              <thead className="sticky top-0 z-10 border-b border-border bg-bg-subtle text-fg-muted">
                <tr className="h-11">
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Tên thương hiệu
                  </th>
                  <th scope="col" className="hidden px-4 py-2.5 font-semibold sm:table-cell">
                    Slug
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold whitespace-nowrap sm:px-4">
                    Số sản phẩm
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pagedItems.map((brand) => {
                  const deleteState = getBrandDeleteState(brand);
                  const reasonId = `brand-delete-reason-${brand.id}`;
                  return (
                    <tr
                      key={brand.id}
                      className="min-h-11 transition-colors hover:bg-bg-subtle/60"
                    >
                      <th scope="row" className="h-11 px-4 py-2.5 font-semibold text-fg">
                        <div className="min-w-0">
                          <p className="wrap-anywhere">{brand.name}</p>
                          <p className="mt-0.5 font-mono text-caption font-normal text-fg-muted sm:hidden">
                            {brand.slug}
                          </p>
                          {!deleteState.canDelete && deleteState.reason ? (
                            <p
                              id={reasonId}
                              className="mt-1 text-caption font-normal text-fg-muted"
                            >
                              Không thể xóa ({deleteState.reason.toLowerCase()})
                            </p>
                          ) : null}
                        </div>
                      </th>
                      <td className="hidden h-11 px-4 py-2.5 font-mono text-caption text-fg-muted sm:table-cell">
                        {brand.slug}
                      </td>
                      <td className="h-11 px-3 py-2.5 text-right font-medium text-fg tabular-nums sm:px-4">
                        {formatBrandProductCount(brand.product_count)}
                      </td>
                      <td className="h-11 px-4 py-2">
                        <div className="flex items-center justify-end gap-1">
                          <StoreButton
                            variant="ghost"
                            size="md"
                            aria-label={`Sửa thương hiệu ${brand.name}`}
                            onClick={() => openEditDialog(brand)}
                            className="w-11 px-0"
                          >
                            <Pencil aria-hidden="true" className="size-4" />
                          </StoreButton>

                          <button
                            type="button"
                            aria-label={`Xóa thương hiệu ${brand.name}`}
                            aria-disabled={!deleteState.canDelete}
                            aria-describedby={!deleteState.canDelete ? reasonId : undefined}
                            title={
                              deleteState.reason
                                ? `${deleteState.reason} — không thể xóa`
                                : `Xóa thương hiệu ${brand.name}`
                            }
                            onClick={() => requestDelete(brand)}
                            className={cn(
                              storeButtonVariants({ variant: "ghost", size: "md" }),
                              "w-11 px-0",
                              deleteState.canDelete
                                ? "text-danger-600 hover:bg-danger-50 hover:text-danger-600"
                                : "aria-disabled:pointer-events-auto cursor-not-allowed opacity-50 hover:bg-transparent hover:text-fg-muted",
                            )}
                          >
                            <Trash2 aria-hidden="true" className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <AdminPagination
              ariaLabel="Phân trang thương hiệu"
              page={currentPage}
              pageSize={pageSize}
              total={visibleItems.length}
              loading={false}
              sizeOptions={[12, 24, 48]}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </>
        ) : null}
      </section>

      <Dialog
        open={editor !== null}
        onOpenChange={(open) => {
          if (!open) closeEditorDialog();
        }}
      >
        <DialogContent showCloseButton={false} className="max-w-md rounded-lg border border-border bg-bg p-6 text-fg">
          <div className="flex items-start justify-between gap-3">
            <DialogHeader>
              <DialogTitle className="text-h3 text-navy-900">
                {editor?.kind === "edit" ? "Chỉnh sửa thương hiệu" : "Thêm thương hiệu mới"}
              </DialogTitle>
              <DialogDescription className="text-body-sm text-fg-muted">
                Thương hiệu mới sẽ xuất hiện ngay trong danh sách chọn khi thêm hoặc sửa sản phẩm.
              </DialogDescription>
            </DialogHeader>
            <button
              type="button"
              aria-label="Đóng hộp thoại"
              disabled={saving}
              onClick={closeEditorDialog}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-50"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>

          <form onSubmit={handleSave} noValidate className="mt-2 space-y-4">
            {formApiError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-danger-600 bg-danger-50 p-3 text-body-sm text-danger-600"
              >
                <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span className="wrap-anywhere">{formApiError}</span>
              </div>
            ) : null}

            <StoreField
              label="Tên thương hiệu"
              htmlFor="brand-name"
              required
              error={fieldErrors.name}
              errorId="brand-name-error"
            >
              <input
                id="brand-name"
                name="name"
                type="text"
                maxLength={255}
                required
                aria-required="true"
                aria-invalid={fieldErrors.name ? true : undefined}
                aria-describedby={fieldErrors.name ? "brand-name-error" : undefined}
                value={draft.name}
                onChange={(event) => handleNameChange(event.target.value)}
                disabled={saving}
                className={storeInputClasses}
              />
            </StoreField>

            <StoreField
              label="Đường dẫn (slug)"
              htmlFor="brand-slug"
              required
              hint="Dùng chữ thường a-z, chữ số 0-9 và gạch ngang đơn, ví dụ: giant-bikes."
              hintId="brand-slug-hint"
              error={fieldErrors.slug}
              errorId="brand-slug-error"
            >
              <input
                id="brand-slug"
                name="slug"
                type="text"
                maxLength={255}
                required
                aria-required="true"
                aria-invalid={fieldErrors.slug ? true : undefined}
                aria-describedby={fieldErrors.slug ? "brand-slug-error" : "brand-slug-hint"}
                value={draft.slug}
                onChange={(event) => handleSlugChange(event.target.value)}
                disabled={saving}
                className={cn(storeInputClasses, "font-mono text-body-sm")}
              />
            </StoreField>

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <StoreButton
                variant="secondary"
                size="md"
                disabled={saving}
                onClick={closeEditorDialog}
              >
                Hủy
              </StoreButton>
              <StoreButton type="submit" variant="primary" size="md" loading={saving}>
                {editor?.kind === "edit" ? "Lưu thay đổi" : "Thêm thương hiệu"}
              </StoreButton>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) closeDeleteDialog();
        }}
      >
        <AlertDialogContent className="max-w-md rounded-lg border border-border bg-bg p-6 text-fg sm:max-w-md">
          <AlertDialogHeader className="text-left sm:place-items-start">
            <AlertDialogTitle className="text-h3 text-navy-900">
              {deleteTarget ? `Xóa thương hiệu "${deleteTarget.name}"?` : "Xóa thương hiệu?"}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-body-sm text-fg-muted">
              {deleteTarget
                ? `Thương hiệu "${deleteTarget.name}" (slug: ${deleteTarget.slug}) hiện không có sản phẩm và sẽ bị xóa vĩnh viễn khỏi hệ thống. Hành động này không thể hoàn tác.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {deleteApiError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-danger-600 bg-danger-50 p-3 text-body-sm text-danger-600"
            >
              <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span className="wrap-anywhere">{deleteApiError}</span>
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <StoreButton
              variant="secondary"
              size="md"
              disabled={deleting}
              onClick={closeDeleteDialog}
            >
              Hủy
            </StoreButton>
            <StoreButton
              variant="danger"
              size="md"
              loading={deleting}
              onClick={() => void confirmDelete()}
            >
              Xóa thương hiệu
            </StoreButton>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
