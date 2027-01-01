"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  FolderTree,
  Layers,
  Pencil,
  Plus,
  Search,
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
  buildCategoryCreatePayload,
  buildCategoryUpdatePayload,
  extractCategoryApiError,
  filterAdminCategories,
  formatProductCount,
  getCategoryDeleteState,
  slugifyCategoryName,
  validateCategoryDraft,
  type AdminCategory,
  type AdminCategoryAttributes,
  type CategoryDraft,
  type CategoryFieldErrors,
} from "@/lib/admin-category";
import {
  createAdminCategory,
  deleteAdminCategory,
  listAdminCategories,
  updateAdminCategory,
} from "@/lib/api/admin-categories";
import { cn } from "@/lib/utils";
import { AdminHeading } from "../layout/admin-heading";

const PAGE_SIZE = 12;

type EditorMode =
  | { kind: "create" }
  | { kind: "edit"; category: AdminCategory }
  | null;

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; items: AdminCategory[]; total: number; page: number; pageSize: number };

type AttributeRow = { id: string; key: string; valuesText: string };

function attributesToRows(attrs?: AdminCategoryAttributes): AttributeRow[] {
  if (!attrs) return [];
  return Object.entries(attrs).map(([key, values], idx) => ({
    id: `attr-${idx}-${key}`,
    key,
    valuesText: values.join(", "),
  }));
}

function rowsToAttributes(rows: AttributeRow[]): AdminCategoryAttributes {
  const result: AdminCategoryAttributes = {};
  for (const row of rows) {
    const key = row.key.trim();
    if (!key) continue;
    const values = row.valuesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    result[key] = [...new Set(values)];
  }
  return result;
}

export function AdminCategories() {
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [loadState, setLoadState] = useState<LoadState>({ status: "loading" });

  const [editor, setEditor] = useState<EditorMode>(null);
  const [draft, setDraft] = useState<CategoryDraft>({ name: "", slug: "" });
  const [attributeRows, setAttributeRows] = useState<AttributeRow[]>([]);
  const [slugTouched, setSlugTouched] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<CategoryFieldErrors>({});
  const [formApiError, setFormApiError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AdminCategory | null>(null);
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
      setPage(1);
      setSubmittedQuery(trimmed);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [query, submittedQuery]);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoadState({ status: "loading" });
      try {
        const result = await listAdminCategories(page, PAGE_SIZE, submittedQuery, controller.signal);
        if (controller.signal.aborted) return;
        // Fallback for unaccented Vietnamese queries (e.g. "xe dap") when backend ILIKE returns 0 rows.
        if (submittedQuery && result.total === 0) {
          const fullPage = await listAdminCategories(1, 100, "", controller.signal);
          if (controller.signal.aborted) return;
          const matched = filterAdminCategories(fullPage.items, submittedQuery);
          const start = (page - 1) * PAGE_SIZE;
          setLoadState({
            status: "ready",
            items: matched.slice(start, start + PAGE_SIZE),
            total: matched.length,
            page,
            pageSize: PAGE_SIZE,
          });
          return;
        }
        if (result.items.length === 0 && result.total > 0 && page > 1) {
          const lastPage = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
          setPage(lastPage);
          return;
        }
        setLoadState({
          status: "ready",
          items: result.items,
          total: result.total,
          page: result.page,
          pageSize: result.page_size,
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        const { message } = extractCategoryApiError(error);
        setLoadState({ status: "error", message });
      }
    }

    void load();
    return () => {
      controller.abort();
    };
  }, [page, submittedQuery, reloadTick]);

  const visibleItems = loadState.status === "ready" ? loadState.items : [];

  const totalPages =
    loadState.status === "ready"
      ? Math.max(1, Math.ceil(loadState.total / loadState.pageSize))
      : 1;

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    setPage(1);
    setSubmittedQuery(trimmed);
  }

  function clearSearch() {
    setQuery("");
    setPage(1);
    setSubmittedQuery("");
  }

  function openCreateDialog() {
    setEditor({ kind: "create" });
    setDraft({ name: "", slug: "" });
    setAttributeRows([]);
    setSlugTouched(false);
    setFieldErrors({});
    setFormApiError("");
  }

  function openEditDialog(category: AdminCategory) {
    setEditor({ kind: "edit", category });
    setDraft({ name: category.name, slug: category.slug });
    setAttributeRows(attributesToRows(category.attributes));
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
    const autoSlug =
      !slugTouched && editor?.kind === "create" ? slugifyCategoryName(nextName) : null;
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

  function addAttributeRow(presetKey = "", presetValues = "") {
    setAttributeRows((prev) => [
      ...prev,
      { id: `attr-${Date.now()}-${prev.length}`, key: presetKey, valuesText: presetValues },
    ]);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || saving) return;

    setFormApiError("");
    const attributes = rowsToAttributes(attributeRows);
    const fullDraft: CategoryDraft = { ...draft, attributes };
    const validationErrors = validateCategoryDraft(fullDraft);
    if (validationErrors.name || validationErrors.slug) {
      setFieldErrors(validationErrors);
      return;
    }
    setFieldErrors({});

    if (editor.kind === "edit") {
      const updatePayload = buildCategoryUpdatePayload(editor.category, fullDraft);
      if (!updatePayload) {
        setEditor(null);
        return;
      }
      setSaving(true);
      try {
        await updateAdminCategory(editor.category.id, updatePayload);
        toast.success("Đã cập nhật danh mục và thuộc tính.");
        setEditor(null);
        refresh();
      } catch (error) {
        const extracted = extractCategoryApiError(error);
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
      const createPayload = buildCategoryCreatePayload(fullDraft);
      await createAdminCategory(createPayload);
      toast.success("Đã tạo danh mục mới.");
      setEditor(null);
      setPage(1);
      refresh();
    } catch (error) {
      const extracted = extractCategoryApiError(error);
      setFormApiError(extracted.message);
      if (extracted.fieldErrors.name || extracted.fieldErrors.slug) {
        setFieldErrors(extracted.fieldErrors);
      }
    } finally {
      setSaving(false);
    }
  }

  function requestDelete(category: AdminCategory) {
    const deleteState = getCategoryDeleteState(category);
    if (!deleteState.canDelete) return;
    setDeleteTarget(category);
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
      await deleteAdminCategory(deleteTarget.id);
      toast.success(`Đã xóa danh mục "${deleteTarget.name}".`);
      setDeleteTarget(null);
      refresh();
    } catch (error) {
      const { message } = extractCategoryApiError(error);
      setDeleteApiError(message);
      refresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="min-w-0 space-y-5">
      <Link
        href="/admin/products"
        className="inline-flex min-h-10 items-center gap-1.5 rounded-md text-body-sm font-medium text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Về trang sản phẩm
      </Link>

      <AdminHeading
        eyebrow="Sản phẩm & Kho"
        title="Quản lý danh mục &amp; thuộc tính"
        description="Tạo, chỉnh sửa danh mục và khai báo sẵn các trục thuộc tính phân loại (Màu sắc, Size, Pin…) để gợi ý nhanh khi tạo sản phẩm."
        action={
          <StoreButton variant="primary" size="md" onClick={openCreateDialog}>
            <Plus aria-hidden="true" className="size-4" />
            Tạo danh mục
          </StoreButton>
        }
      />

      <section
        aria-label="Danh sách danh mục"
        className="min-w-0 overflow-hidden rounded-[12px] border border-border bg-bg"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5">
          <form
            role="search"
            onSubmit={handleSearchSubmit}
            className="flex w-full items-center gap-2 sm:max-w-md"
          >
            <div className="relative min-w-0 flex-1">
              <label htmlFor="admin-category-search" className="sr-only">
                Tìm kiếm danh mục theo tên hoặc slug
              </label>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
              />
              <input
                id="admin-category-search"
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
                  className="absolute top-1/2 right-1 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-sm text-fg-muted hover:bg-bg-subtle hover:text-fg"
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
                ? `${formatProductCount(loadState.total)} kết quả phù hợp`
                : `Tổng ${formatProductCount(loadState.total)} danh mục`}
            </p>
          ) : null}
        </div>

        {loadState.status === "loading" ? (
          <div role="status" aria-live="polite" className="divide-y divide-border p-4">
            <span className="sr-only">Đang tải danh sách danh mục…</span>
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="flex min-h-12 items-center justify-between gap-4 py-3">
                <StoreSkeleton className="h-4 w-40" />
                <StoreSkeleton className="hidden h-4 w-28 sm:block" />
                <StoreSkeleton className="h-4 w-12" />
              </div>
            ))}
          </div>
        ) : null}

        {loadState.status === "error" ? (
          <div role="alert" className="p-4 sm:p-6">
            <EmptyState
              icon={<AlertCircle aria-hidden="true" className="size-8 text-danger-600" />}
              title="Không thể tải danh sách danh mục"
              description={loadState.message}
            >
              <StoreButton variant="secondary" size="md" onClick={refresh}>
                Thử lại
              </StoreButton>
            </EmptyState>
          </div>
        ) : null}

        {loadState.status === "ready" && !isSearching && loadState.total === 0 ? (
          <div className="p-4 sm:p-6">
            <EmptyState
              icon={<FolderTree aria-hidden="true" className="size-8 text-fg-muted" />}
              title="Chưa có danh mục — Tạo danh mục đầu tiên"
              description="Thêm danh mục để phân loại xe đạp và phụ kiện trên cửa hàng."
            >
              <StoreButton variant="secondary" size="md" onClick={openCreateDialog}>
                <Plus aria-hidden="true" className="size-4" />
                Tạo danh mục đầu tiên
              </StoreButton>
            </EmptyState>
          </div>
        ) : null}

        {loadState.status === "ready" && isSearching && visibleItems.length === 0 ? (
          <div className="p-4 sm:p-6">
            <EmptyState
              title="Không tìm thấy danh mục phù hợp"
              description={`Không có danh mục nào khớp với từ khóa "${submittedQuery}".`}
            >
              <StoreButton variant="secondary" size="md" onClick={clearSearch}>
                Xóa bộ lọc
              </StoreButton>
            </EmptyState>
          </div>
        ) : null}

        {loadState.status === "ready" && visibleItems.length > 0 ? (
          <>
            <div className="max-h-[calc(100dvh-20rem)] overflow-auto">
              <table className="w-full border-collapse text-left text-body-sm">
                <thead className="sticky top-0 z-10 border-b border-border bg-bg-subtle text-caption text-fg-muted">
                  <tr className="h-11">
                    <th scope="col" className="px-4 py-2.5 font-semibold">
                      Tên danh mục
                    </th>
                    <th scope="col" className="hidden px-4 py-2.5 font-semibold sm:table-cell">
                      Slug
                    </th>
                    <th scope="col" className="hidden px-4 py-2.5 font-semibold md:table-cell">
                      Thuộc tính mặc định
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2.5 text-right font-semibold whitespace-nowrap sm:px-4"
                    >
                      Số sản phẩm
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visibleItems.map((category) => {
                    const deleteState = getCategoryDeleteState(category);
                    const reasonId = `category-delete-reason-${category.id}`;
                    const attrEntries = Object.entries(category.attributes ?? {});
                    return (
                      <tr
                        key={category.id}
                        className="min-h-12 transition-colors hover:bg-bg-subtle/60"
                      >
                        <th scope="row" className="px-4 py-3 font-semibold text-navy-900">
                          <div className="min-w-0">
                            <p className="wrap-anywhere">{category.name}</p>
                            <p className="mt-0.5 font-mono text-caption font-normal text-fg-muted sm:hidden">
                              {category.slug}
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
                        <td className="hidden px-4 py-3 font-mono text-caption text-fg-muted sm:table-cell">
                          {category.slug}
                        </td>
                        <td className="hidden px-4 py-3 md:table-cell">
                          {attrEntries.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {attrEntries.map(([key, vals]) => (
                                <span
                                  key={key}
                                  className="inline-flex items-center gap-1 rounded-md bg-navy-50 px-2 py-0.5 text-caption text-navy-700"
                                >
                                  <strong className="font-semibold">{key}:</strong>
                                  <span className="max-w-36 truncate">{vals.join(", ") || "—"}</span>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-caption text-fg-muted">Chưa cấu hình</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-medium text-fg tabular-nums sm:px-4">
                          {formatProductCount(category.product_count)}
                        </td>
                        <td className="px-4 py-2">
                          <div className="flex items-center justify-end gap-1">
                            <StoreButton
                              variant="ghost"
                              size="md"
                              aria-label={`Sửa danh mục ${category.name}`}
                              onClick={() => openEditDialog(category)}
                              className="size-9 px-0"
                            >
                              <Pencil aria-hidden="true" className="size-4" />
                            </StoreButton>

                            <button
                              type="button"
                              aria-label={`Xóa danh mục ${category.name}`}
                              aria-disabled={!deleteState.canDelete}
                              aria-describedby={!deleteState.canDelete ? reasonId : undefined}
                              title={
                                deleteState.reason
                                  ? `${deleteState.reason} — không thể xóa`
                                  : `Xóa danh mục ${category.name}`
                              }
                              onClick={() => requestDelete(category)}
                              className={cn(
                                storeButtonVariants({ variant: "ghost", size: "md" }),
                                "size-9 px-0",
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

            {totalPages > 1 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
                <p className="text-body-sm text-fg-muted tabular-nums">
                  Trang {loadState.page} / {totalPages}
                </p>
                <div className="flex items-center gap-2">
                  <StoreButton
                    variant="secondary"
                    size="sm"
                    disabled={loadState.page <= 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  >
                    <ChevronLeft aria-hidden="true" className="size-4" />
                    Trước
                  </StoreButton>
                  <StoreButton
                    variant="secondary"
                    size="sm"
                    disabled={loadState.page >= totalPages}
                    onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                  >
                    Sau
                    <ChevronRight aria-hidden="true" className="size-4" />
                  </StoreButton>
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </section>

      <Dialog
        open={editor !== null}
        onOpenChange={(open) => {
          if (!open) closeEditorDialog();
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="flex max-h-[90dvh] max-w-xl flex-col gap-0 overflow-hidden rounded-xl border border-border bg-bg p-0 text-fg sm:max-w-xl"
        >
          <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-4">
            <DialogHeader>
              <DialogTitle className="text-h3 text-navy-900">
                {editor?.kind === "edit" ? "Chỉnh sửa danh mục & thuộc tính" : "Tạo danh mục mới"}
              </DialogTitle>
              <DialogDescription className="text-body-sm text-fg-muted">
                Tên hiển thị, đường dẫn và bộ thuộc tính gợi ý cho sản phẩm thuộc danh mục này.
              </DialogDescription>
            </DialogHeader>
            <button
              type="button"
              aria-label="Đóng hộp thoại"
              disabled={saving}
              onClick={closeEditorDialog}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg disabled:opacity-50"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>

          <form onSubmit={handleSave} noValidate className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
              {formApiError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-danger-600/30 bg-danger-50 p-3 text-body-sm text-danger-600"
                >
                  <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <span className="wrap-anywhere">{formApiError}</span>
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <StoreField
                  label="Tên danh mục"
                  htmlFor="category-name"
                  required
                  error={fieldErrors.name}
                  errorId="category-name-error"
                >
                  <input
                    id="category-name"
                    name="name"
                    type="text"
                    maxLength={255}
                    required
                    aria-required="true"
                    aria-invalid={fieldErrors.name ? true : undefined}
                    aria-describedby={fieldErrors.name ? "category-name-error" : undefined}
                    value={draft.name}
                    onChange={(event) => handleNameChange(event.target.value)}
                    disabled={saving}
                    className={storeInputClasses}
                  />
                </StoreField>

                <StoreField
                  label="Đường dẫn (slug)"
                  htmlFor="category-slug"
                  required
                  hint="Chữ thường a-z, số 0-9 và gạch ngang."
                  hintId="category-slug-hint"
                  error={fieldErrors.slug}
                  errorId="category-slug-error"
                >
                  <input
                    id="category-slug"
                    name="slug"
                    type="text"
                    maxLength={255}
                    required
                    aria-required="true"
                    aria-invalid={fieldErrors.slug ? true : undefined}
                    aria-describedby={
                      fieldErrors.slug ? "category-slug-error" : "category-slug-hint"
                    }
                    value={draft.slug}
                    onChange={(event) => handleSlugChange(event.target.value)}
                    disabled={saving}
                    className={cn(storeInputClasses, "font-mono text-body-sm")}
                  />
                </StoreField>
              </div>

              {/* Category Attributes Editor */}
              <div className="space-y-3 rounded-xl border border-border bg-bg-subtle/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-body-sm font-semibold text-navy-900">
                      <Layers aria-hidden className="size-4 text-brand-600" />
                      Thuộc tính phân loại mặc định
                    </h3>
                    <p className="text-caption text-fg-muted">
                      Khai báo sẵn các trục (VD: Màu sắc, Size, Pin) để tự động gợi ý trong trình tạo sản phẩm.
                    </p>
                  </div>
                  <StoreButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={saving}
                    onClick={() => addAttributeRow()}
                  >
                    <Plus aria-hidden className="size-3.5" />
                    Thêm thuộc tính
                  </StoreButton>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    { key: "Màu sắc", vals: "Đen, Trắng, Đỏ, Xanh dương" },
                    { key: "Size", vals: "S, M, L, XL" },
                    { key: "Pin", vals: "36V 10Ah, 48V 15Ah" },
                  ].map((preset) => (
                    <button
                      key={preset.key}
                      type="button"
                      disabled={
                        saving ||
                        attributeRows.some(
                          (r) => r.key.trim().toLowerCase() === preset.key.toLowerCase(),
                        )
                      }
                      onClick={() => addAttributeRow(preset.key, preset.vals)}
                      className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-[11px] font-medium text-brand-900 hover:bg-brand-100 disabled:opacity-45"
                    >
                      + {preset.key}
                    </button>
                  ))}
                </div>

                {attributeRows.length === 0 ? (
                  <p className="text-caption text-fg-muted">
                    Chưa có thuộc tính mặc định. Bạn có thể bỏ trống hoặc thêm các trục thường dùng.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {attributeRows.map((row, idx) => (
                      <div key={row.id} className="grid gap-2 sm:grid-cols-[140px_1fr_auto]">
                        <input
                          type="text"
                          maxLength={64}
                          disabled={saving}
                          aria-label={`Tên thuộc tính ${idx + 1}`}
                          placeholder="VD: Màu sắc"
                          value={row.key}
                          onChange={(e) =>
                            setAttributeRows((prev) =>
                              prev.map((item) =>
                                item.id === row.id ? { ...item, key: e.target.value } : item,
                              ),
                            )
                          }
                          className={cn(storeInputClasses, "h-9 text-caption font-semibold")}
                        />
                        <input
                          type="text"
                          disabled={saving}
                          aria-label={`Giá trị cho thuộc tính ${row.key || idx + 1}`}
                          placeholder="Giá trị ngăn cách bằng dấu phẩy (VD: Đen, Trắng, Đỏ)"
                          value={row.valuesText}
                          onChange={(e) =>
                            setAttributeRows((prev) =>
                              prev.map((item) =>
                                item.id === row.id ? { ...item, valuesText: e.target.value } : item,
                              ),
                            )
                          }
                          className={cn(storeInputClasses, "h-9 text-caption")}
                        />
                        <button
                          type="button"
                          aria-label={`Xóa thuộc tính ${row.key || idx + 1}`}
                          disabled={saving}
                          onClick={() =>
                            setAttributeRows((prev) => prev.filter((item) => item.id !== row.id))
                          }
                          className="grid size-9 place-items-center rounded-md text-fg-muted hover:bg-danger-50 hover:text-danger-600"
                        >
                          <Trash2 aria-hidden className="size-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-border bg-bg-subtle px-6 py-3 sm:flex-row sm:justify-end">
              <StoreButton variant="secondary" size="md" disabled={saving} onClick={closeEditorDialog}>
                Hủy
              </StoreButton>
              <StoreButton type="submit" variant="primary" size="md" loading={saving}>
                {editor?.kind === "edit" ? "Lưu thay đổi" : "Tạo danh mục"}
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
        <AlertDialogContent className="max-w-md rounded-xl border border-border bg-bg p-6 text-fg sm:max-w-md">
          <AlertDialogHeader className="text-left sm:place-items-start">
            <AlertDialogTitle className="text-h3 text-navy-900">
              {deleteTarget ? `Xóa danh mục "${deleteTarget.name}"?` : "Xóa danh mục?"}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-body-sm text-fg-muted">
              {deleteTarget
                ? `Danh mục "${deleteTarget.name}" (slug: ${deleteTarget.slug}) hiện không có sản phẩm và sẽ bị xóa vĩnh viễn khỏi hệ thống cũng như bộ lọc cửa hàng. Hành động này không thể hoàn tác.`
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
            <StoreButton variant="secondary" size="md" disabled={deleting} onClick={closeDeleteDialog}>
              Hủy
            </StoreButton>
            <StoreButton
              variant="danger"
              size="md"
              loading={deleting}
              onClick={() => void confirmDelete()}
            >
              Xóa danh mục
            </StoreButton>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
