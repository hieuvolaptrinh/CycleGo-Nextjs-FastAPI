"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Boxes, Check, EyeOff, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { StoreButton, storeButtonVariants } from "@/components/storefront/button";
import { storeInputClasses } from "@/components/storefront/form-field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { adminApi } from "@/lib/api";
import {
  validateStockInput,
  variantAction,
  variantOptionLabel,
} from "@/lib/admin-inventory";
import { formatVnd } from "@/lib/format";
import type {
  AdminInventoryUpdateResponse,
  AdminProduct,
  AdminProductsPage,
  AdminVariant,
  AdminVariantDeleteResponse,
} from "@/lib/types";
import { AdminHeading } from "../layout/admin-heading";
import { VariantEditor } from "./variant-editor";
import { AdminPagination } from "../layout/admin-pagination";

async function fetchAllProducts(signal: AbortSignal): Promise<AdminProduct[]> {
  const first = await adminApi.get<AdminProductsPage>("products?page=1&page_size=100", { signal });
  const items = [...first.items];
  const pages = Math.ceil(first.total / first.page_size);
  for (let page = 2; page <= pages; page++) {
    const next = await adminApi.get<AdminProductsPage>(`products?page=${page}&page_size=100`, {
      signal,
    });
    items.push(...next.items);
  }
  return items;
}

function StockBadge({ variant }: { variant: AdminVariant }) {
  if (!variant.is_active) {
    return (
      <span className="inline-flex h-6 items-center rounded-sm bg-neutral-100 px-2 text-caption text-fg-muted">
        Đã ẩn
      </span>
    );
  }
  if (variant.available_quantity <= 0) {
    return (
      <span className="inline-flex h-6 items-center rounded-sm bg-neutral-100 px-2 text-caption text-fg-muted">
        Hết hàng
      </span>
    );
  }
  if (variant.available_quantity <= 2) {
    return (
      <span className="inline-flex h-6 items-center rounded-sm bg-brand-50 px-2 text-caption text-warning-600 tabular-nums">
        Còn {variant.available_quantity} chiếc
      </span>
    );
  }
  return (
    <span className="inline-flex h-6 items-center rounded-sm bg-success-50 px-2 text-caption text-success-600">
      Còn hàng
    </span>
  );
}

export function AdminInventory() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedProductId = Number(searchParams.get("product_id") || "");

  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [productsAttempt, setProductsAttempt] = useState(0);

  const [selectedId, setSelectedId] = useState<number | null>(
    Number.isInteger(requestedProductId) && requestedProductId > 0 ? requestedProductId : null,
  );

  const [variants, setVariants] = useState<AdminVariant[]>([]);
  const [variantPage, setVariantPage] = useState(1);
  const [variantPageSize, setVariantPageSize] = useState(12);
  const [loadingVariants, setLoadingVariants] = useState(false);
  const [variantsError, setVariantsError] = useState("");
  const [variantsAttempt, setVariantsAttempt] = useState(0);

  const [stockDrafts, setStockDrafts] = useState<Record<number, string>>({});
  const [stockErrors, setStockErrors] = useState<Record<number, string>>({});
  const [savingSku, setSavingSku] = useState<string | null>(null);

  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<AdminVariant | "new" | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminVariant | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoadingProducts(true);
      setProductsError("");
      try {
        const items = await fetchAllProducts(controller.signal);
        if (controller.signal.aborted) return;
        setProducts(items);
        setSelectedId((current) => {
          if (current && items.some((item) => item.id === current)) return current;
          if (
            Number.isInteger(requestedProductId) &&
            items.some((item) => item.id === requestedProductId)
          ) {
            return requestedProductId;
          }
          return items[0]?.id ?? null;
        });
      } catch (cause) {
        if (!controller.signal.aborted) {
          setProductsError(
            cause instanceof Error ? cause.message : "Không tải được danh sách sản phẩm.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoadingProducts(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [productsAttempt, requestedProductId]);

  useEffect(() => {
    if (!selectedId) {
      setVariants([]);
      return;
    }
    const controller = new AbortController();
    async function load() {
      setLoadingVariants(true);
      setVariantsError("");
      try {
        const items = await adminApi.get<AdminVariant[]>(`products/${selectedId}/variants`, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setVariants(items);
        setStockDrafts(
          Object.fromEntries(items.map((item) => [item.id, String(item.on_hand)])),
        );
        setStockErrors({});
      } catch (cause) {
        if (!controller.signal.aborted) {
          setVariantsError(
            cause instanceof Error ? cause.message : "Không tải được danh sách SKU.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoadingVariants(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [selectedId, variantsAttempt]);

  const selectedProduct = useMemo(
    () => products.find((item) => item.id === selectedId) ?? null,
    [products, selectedId],
  );

  const variantPageCount = Math.max(1, Math.ceil(variants.length / variantPageSize));
  const currentVariantPage = Math.min(variantPage, variantPageCount);
  const pagedVariants = variants.slice(
    (currentVariantPage - 1) * variantPageSize,
    currentVariantPage * variantPageSize,
  );

  const totals = useMemo(
    () =>
      variants.reduce(
        (acc, item) => ({
          onHand: acc.onHand + item.on_hand,
          reserved: acc.reserved + item.reserved,
          available: acc.available + item.available_quantity,
        }),
        { onHand: 0, reserved: 0, available: 0 },
      ),
    [variants],
  );

  const selectProduct = useCallback(
    (productId: number) => {
      setSelectedId(productId);
      setVariantPage(1);
      setNotice("");
      router.replace(`/admin/inventory?product_id=${productId}`, { scroll: false });
    },
    [router],
  );

  async function handleSaveStock(event: FormEvent<HTMLFormElement>, variant: AdminVariant) {
    event.preventDefault();
    if (savingSku) return;

    const raw = stockDrafts[variant.id] ?? String(variant.on_hand);
    const parsed = validateStockInput(raw);
    if (parsed.error || parsed.value === null) {
      setStockErrors((previous) => ({ ...previous, [variant.id]: parsed.error ?? "Tồn kho không hợp lệ." }));
      return;
    }

    setSavingSku(variant.sku);
    setStockErrors((previous) => {
      const next = { ...previous };
      delete next[variant.id];
      return next;
    });
    setNotice("");

    try {
      const updated = await adminApi.patch<AdminInventoryUpdateResponse>(
        `inventory/${encodeURIComponent(variant.sku)}`,
        { on_hand: parsed.value },
      );
      setVariants((previous) =>
        previous.map((item) =>
          item.id === variant.id
            ? {
                ...item,
                on_hand: updated.on_hand,
                reserved: updated.reserved,
                available_quantity: updated.available_quantity,
              }
            : item,
        ),
      );
      setStockDrafts((previous) => ({ ...previous, [variant.id]: String(updated.on_hand) }));
      setNotice(`Đã cập nhật tồn kho ${updated.sku} thành ${updated.on_hand}.`);
    } catch (cause) {
      setStockErrors((previous) => ({
        ...previous,
        [variant.id]: cause instanceof Error ? cause.message : "Không thể cập nhật tồn kho.",
      }));
    } finally {
      setSavingSku(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || !selectedProduct || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const result = await adminApi.delete<AdminVariantDeleteResponse>(
        `products/${selectedProduct.id}/variants/${deleteTarget.id}`,
      );
      setNotice(
        result.soft_deleted
          ? `Đã ẩn bán biến thể ${deleteTarget.sku}.`
          : `Đã xóa biến thể ${deleteTarget.sku}.`,
      );
      setDeleteTarget(null);
      setVariantsAttempt((value) => value + 1);
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : "Thao tác chưa hoàn tất.");
    } finally {
      setDeleting(false);
    }
  }

  const hideTarget = deleteTarget ? variantAction(deleteTarget) === "hide" : false;

  return (
    <>
      <AdminHeading
        title="Kho & biến thể"
        description="Chọn sản phẩm để xem danh sách SKU, điều chỉnh tồn kho thực tế và quản lý size, màu, giá."
        action={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/products"
              className={storeButtonVariants({ variant: "secondary" })}
            >
              Sản phẩm
            </Link>
            <StoreButton
              disabled={!selectedProduct}
              onClick={() => {
                setNotice("");
                setEditor("new");
              }}
            >
              <Plus aria-hidden /> Thêm biến thể
            </StoreButton>
          </div>
        }
      />

      {notice && (
        <p role="status" className="mb-4 rounded-md bg-success-50 px-4 py-3 text-body-sm text-success-600">
          {notice}
        </p>
      )}

      {productsError && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-md bg-danger-50 px-4 py-3 text-body-sm text-danger-600"
        >
          <span>{productsError}</span>
          <StoreButton
            variant="ghost"
            size="sm"
            onClick={() => setProductsAttempt((value) => value + 1)}
          >
            Thử lại
          </StoreButton>
        </div>
      )}

      <section
        aria-label="Chọn sản phẩm và quản lý SKU"
        className="min-w-0 overflow-hidden rounded-xl border border-border bg-bg"
      >
        <div className="flex flex-col gap-4 border-b border-border p-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 flex-1 max-w-md">
            <label
              htmlFor="inventory-product-select"
              className="mb-1.5 block text-body-sm font-medium text-fg-muted"
            >
              Mẫu sản phẩm
            </label>
            <select
              id="inventory-product-select"
              className={storeInputClasses}
              disabled={loadingProducts || products.length === 0}
              value={selectedId ?? ""}
              onChange={(event) => {
                const nextId = Number(event.target.value);
                if (nextId > 0) selectProduct(nextId);
              }}
            >
              {products.length === 0 ? (
                <option value="">
                  {loadingProducts ? "Đang tải sản phẩm…" : "Chưa có sản phẩm nào"}
                </option>
              ) : (
                products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} ({product.category.name})
                  </option>
                ))
              )}
            </select>
          </div>

          {selectedProduct && (
            <dl className="flex flex-wrap gap-6 text-body-sm">
              <div>
                <dt className="text-caption text-fg-muted">Số SKU</dt>
                <dd className="font-semibold tabular-nums text-fg">{variants.length}</dd>
              </div>
              <div>
                <dt className="text-caption text-fg-muted">Tổng tồn (on_hand)</dt>
                <dd className="font-semibold tabular-nums text-fg">{totals.onHand}</dd>
              </div>
              <div>
                <dt className="text-caption text-fg-muted">Đang giữ</dt>
                <dd className="font-semibold tabular-nums text-fg">{totals.reserved}</dd>
              </div>
              <div>
                <dt className="text-caption text-fg-muted">Còn bán</dt>
                <dd className="font-semibold tabular-nums text-fg">{totals.available}</dd>
              </div>
            </dl>
          )}
        </div>

        {variantsError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 bg-danger-50 px-4 py-3 text-body-sm text-danger-600"
          >
            <span>{variantsError}</span>
            <StoreButton
              variant="ghost"
              size="sm"
              onClick={() => setVariantsAttempt((value) => value + 1)}
            >
              Thử lại
            </StoreButton>
          </div>
        )}

        {loadingProducts || loadingVariants ? (
          <p role="status" className="px-4 py-6 text-body-sm text-fg-muted">
            Đang tải danh sách SKU…
          </p>
        ) : !selectedProduct ? (
          <div className="grid justify-items-center gap-2 px-4 py-12 text-center">
            <Package aria-hidden className="size-7 text-fg-muted" />
            <h2 className="font-semibold text-fg">Chưa có sản phẩm</h2>
            <p className="text-body-sm text-fg-muted">
              Tạo sản phẩm trước để quản lý biến thể và tồn kho theo SKU.
            </p>
            <Link
              href="/admin/products"
              className={storeButtonVariants({ variant: "secondary" })}
            >
              Đi tới Sản phẩm
            </Link>
          </div>
        ) : variants.length === 0 ? (
          <div className="grid justify-items-center gap-2 px-4 py-12 text-center">
            <Boxes aria-hidden className="size-7 text-fg-muted" />
            <h2 className="font-semibold text-fg">Chưa có biến thể nào</h2>
            <p className="text-body-sm text-fg-muted">
              Thêm biến thể đầu tiên cho {selectedProduct.name} để bắt đầu quản lý tồn kho.
            </p>
            <StoreButton variant="secondary" onClick={() => setEditor("new")}>
              Thêm biến thể đầu tiên
            </StoreButton>
          </div>
        ) : (
          <div className="h-[calc(100dvh-17rem)] overflow-auto">
            <table className="w-full text-left text-body-sm">
              <thead className="sticky top-0 z-10 border-b border-border bg-bg-subtle text-caption text-fg-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5">SKU</th>
                  <th scope="col" className="px-4 py-2.5">Size / Màu</th>
                  <th scope="col" className="px-4 py-2.5 text-right">Giá bán</th>
                  <th scope="col" className="px-4 py-2.5">Tồn kho (on_hand)</th>
                  <th scope="col" className="hidden px-4 py-2.5 text-right md:table-cell">Đang giữ</th>
                  <th scope="col" className="px-4 py-2.5 text-right">Còn bán</th>
                  <th scope="col" className="hidden pl-14 pr-4 py-2.5 text-left sm:table-cell">Trạng thái</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pagedVariants.map((variant) => {
                  const action = variantAction(variant);
                  const draftValue = stockDrafts[variant.id] ?? String(variant.on_hand);
                  const rowError = stockErrors[variant.id];
                  const dirty = draftValue.trim() !== String(variant.on_hand);
                  const isSaving = savingSku === variant.sku;

                  return (
                    <tr key={variant.id} className="min-h-11 align-top hover:bg-bg-subtle">
                      <th scope="row" className="px-4 py-2.5 font-mono text-caption font-medium text-fg">
                        {variant.sku}
                      </th>
                      <td className="px-4 py-2.5 text-fg">
                        <div>{variantOptionLabel(variant)}</div>
                        <div className="mt-1 sm:hidden">
                          <StockBadge variant={variant} />
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium tabular-nums text-fg">
                        {formatVnd(variant.unit_price_minor)}
                      </td>
                      <td className="px-4 py-2">
                        <form
                          noValidate
                          className="flex items-center gap-2"
                          onSubmit={(event) => void handleSaveStock(event, variant)}
                        >
                          <input
                            type="number"
                            min="0"
                            step="1"
                            inputMode="numeric"
                            aria-label={`Tồn kho cho ${variant.sku}`}
                            aria-invalid={!!rowError}
                            aria-describedby={rowError ? `stock-error-${variant.id}` : undefined}
                            value={draftValue}
                            disabled={isSaving}
                            onChange={(event) => {
                              setStockDrafts((previous) => ({
                                ...previous,
                                [variant.id]: event.target.value,
                              }));
                              setStockErrors((previous) => {
                                if (!previous[variant.id]) return previous;
                                const next = { ...previous };
                                delete next[variant.id];
                                return next;
                              });
                            }}
                            className="h-9 w-24 rounded-sm border border-border bg-bg px-2.5 text-right text-body-sm tabular-nums text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 aria-[invalid=true]:border-danger-600"
                          />
                          <StoreButton
                            type="submit"
                            variant="secondary"
                            size="sm"
                            loading={isSaving}
                            disabled={!dirty || isSaving}
                            aria-label={`Lưu tồn kho ${variant.sku}`}
                          >
                            {!isSaving && <Check aria-hidden className="size-3.5" />}
                            Lưu
                          </StoreButton>
                        </form>
                        {rowError && (
                          <p
                            id={`stock-error-${variant.id}`}
                            role="alert"
                            className="mt-1 max-w-64 text-caption text-danger-600"
                          >
                            {rowError}
                          </p>
                        )}
                      </td>
                      <td className="hidden px-4 py-2.5 text-right tabular-nums text-fg-muted md:table-cell">
                        {variant.reserved}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-fg">
                        {variant.available_quantity}
                      </td>
                      <td className="hidden pl-14 pr-4 py-2.5 sm:table-cell">
                        <StockBadge variant={variant} />
                      </td>
                      <td className="px-2 py-1">
                        <div className="flex justify-end">
                          <StoreButton
                            variant="ghost"
                            className="size-11 px-0"
                            aria-label={`Sửa biến thể ${variant.sku}`}
                            title="Sửa biến thể"
                            onClick={() => {
                              setNotice("");
                              setEditor(variant);
                            }}
                          >
                            <Pencil aria-hidden className="size-4" />
                          </StoreButton>
                          {action && (
                            <StoreButton
                              variant="ghost"
                              className="size-11 px-0 text-danger-600"
                              aria-label={`${action === "hide" ? "Ẩn bán" : "Xóa"} biến thể ${variant.sku}`}
                              title={action === "hide" ? "Ẩn bán" : "Xóa biến thể"}
                              onClick={() => {
                                setDeleteError("");
                                setDeleteTarget(variant);
                              }}
                            >
                              {action === "hide" ? (
                                <EyeOff aria-hidden className="size-4" />
                              ) : (
                                <Trash2 aria-hidden className="size-4" />
                              )}
                            </StoreButton>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <AdminPagination
              ariaLabel="Phân trang biến thể"
              page={currentVariantPage}
              pageSize={variantPageSize}
              total={variants.length}
              loading={false}
              sizeOptions={[12, 24, 48]}
              onPageChange={setVariantPage}
              onPageSizeChange={(size) => {
                setVariantPageSize(size);
                setVariantPage(1);
              }}
            />
          </div>
        )}
      </section>

      {editor && selectedProduct && (
        <VariantEditor
          product={selectedProduct}
          variant={editor === "new" ? null : editor}
          onClose={() => setEditor(null)}
          onSaved={(saved, created) => {
            setNotice(
              created
                ? `Đã thêm biến thể ${saved.sku}.`
                : `Đã cập nhật biến thể ${saved.sku}.`,
            );
            setEditor(null);
            setVariantsAttempt((value) => value + 1);
          }}
        />
      )}

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
      >
        <DialogContent showCloseButton={!deleting} className="p-6">
          <DialogHeader>
            <DialogTitle className="pr-5 text-h3">
              {hideTarget ? "Ẩn bán" : "Xóa"} biến thể “{deleteTarget?.sku}”?
            </DialogTitle>
            <DialogDescription>
              {hideTarget
                ? "Biến thể này đã từng xuất hiện trong đơn hàng nên sẽ được ẩn khỏi cửa hàng để giữ lịch sử giao dịch."
                : "Biến thể và dòng tồn kho tương ứng sẽ bị xóa vĩnh viễn. Nếu đã phát sinh giao dịch, hệ thống sẽ tự động ẩn bán."}
            </DialogDescription>
          </DialogHeader>
          {deleteError && (
            <p role="alert" className="text-body-sm text-danger-600">
              {deleteError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <StoreButton
              variant="secondary"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Hủy
            </StoreButton>
            <StoreButton
              variant="danger"
              loading={deleting}
              onClick={() => void confirmDelete()}
            >
              {hideTarget ? "Ẩn bán" : "Xóa biến thể"}
            </StoreButton>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
