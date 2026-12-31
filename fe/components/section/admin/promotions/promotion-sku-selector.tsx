"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Layers3, Loader2, Search, X } from "lucide-react";
import { StoreButton } from "@/components/storefront/button";
import { listProductVariants } from "@/lib/api/admin-commerce";
import { pruneVariantIdsForProducts } from "@/lib/admin-promotion";
import { formatVnd } from "@/lib/format";
import type { AdminProduct, AdminVariant } from "@/lib/types";
import { cn } from "@/lib/utils";

type PromotionSkuSelectorProps = {
  selectedProductIds: number[];
  products: AdminProduct[];
  selectedVariantIds: number[];
  onChange: (nextVariantIds: number[]) => void;
  onVariantsChange?: (variantsByProduct: Record<number, AdminVariant[]>) => void;
  disabled?: boolean;
  error?: string;
  hint?: string;
};

function formatVariantSummary(variant: AdminVariant): string {
  if (variant.options && Object.keys(variant.options).length > 0) {
    return Object.entries(variant.options)
      .filter(([, value]) => Boolean(value?.trim()))
      .map(([key, value]) => `${key}: ${value}`)
      .join(" · ");
  }
  const parts = [variant.color, variant.size].filter((item): item is string => Boolean(item?.trim()));
  return parts.length > 0 ? parts.join(" · ") : "Phiên bản tiêu chuẩn";
}

export function PromotionSkuSelector({
  selectedProductIds,
  products,
  selectedVariantIds,
  onChange,
  onVariantsChange,
  disabled = false,
  error,
  hint,
}: PromotionSkuSelectorProps) {
  const [expanded, setExpanded] = useState(() => selectedVariantIds.length > 0);
  const [skuQuery, setSkuQuery] = useState("");
  const [variantsByProduct, setVariantsByProduct] = useState<Record<number, AdminVariant[]>>({});
  const [loadingProductIds, setLoadingProductIds] = useState<number[]>([]);
  const [loadError, setLoadError] = useState("");

  const fetchedRef = useRef<Set<number>>(new Set());
  const selectedVariantIdsRef = useRef(selectedVariantIds);
  const onChangeRef = useRef(onChange);
  const onVariantsChangeRef = useRef(onVariantsChange);

  useEffect(() => {
    selectedVariantIdsRef.current = selectedVariantIds;
    onChangeRef.current = onChange;
    onVariantsChangeRef.current = onVariantsChange;
  }, [selectedVariantIds, onChange, onVariantsChange]);

  const productById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );

  // Fetch variants lazily for newly selected products whenever the panel is expanded
  // or when existing variant_ids need to be displayed/validated.
  const shouldFetch = expanded || selectedVariantIds.length > 0;

  useEffect(() => {
    if (!shouldFetch || selectedProductIds.length === 0) return;

    const missing = selectedProductIds.filter((id) => !fetchedRef.current.has(id));
    if (missing.length === 0) return;

    const controller = new AbortController();

    async function fetchMissing() {
      setLoadingProductIds((prev) => Array.from(new Set([...prev, ...missing])));
      setLoadError("");
      const results = await Promise.allSettled(
        missing.map(async (productId) => {
          const items = await listProductVariants(productId, controller.signal);
          return { productId, items };
        }),
      );

      if (controller.signal.aborted) return;

      let hadError = false;
      setVariantsByProduct((prev) => {
        const next = { ...prev };
        for (const result of results) {
          if (result.status === "fulfilled") {
            fetchedRef.current.add(result.value.productId);
            next[result.value.productId] = result.value.items;
          } else {
            hadError = true;
          }
        }
        return next;
      });

      if (hadError) {
        setLoadError("Không tải được danh sách SKU của một số sản phẩm. Hãy thử mở lại.");
      }
      setLoadingProductIds((prev) => prev.filter((id) => !missing.includes(id)));
    }

    void fetchMissing();
    return () => controller.abort();
  }, [shouldFetch, selectedProductIds]);

  useEffect(() => {
    onVariantsChangeRef.current?.(variantsByProduct);
  }, [variantsByProduct]);

  // Automatically prune selected variant_ids that no longer belong to selectedProductIds
  useEffect(() => {
    const current = selectedVariantIdsRef.current;
    if (current.length === 0) return;
    if (selectedProductIds.length === 0) {
      onChangeRef.current([]);
      return;
    }
    const variantOwner = new Map<number, number>();
    for (const [productIdStr, list] of Object.entries(variantsByProduct)) {
      const pid = Number(productIdStr);
      for (const variant of list) {
        variantOwner.set(variant.id, pid);
      }
    }
    const allSelectedLoaded = selectedProductIds.every((id) => fetchedRef.current.has(id));
    const pruned = pruneVariantIdsForProducts(
      current,
      selectedProductIds,
      variantOwner,
      allSelectedLoaded,
    );
    if (pruned.length !== current.length) {
      onChangeRef.current(pruned);
    }
  }, [selectedProductIds, variantsByProduct]);

  const keyword = skuQuery.trim().toLowerCase();

  const groupedVariants = useMemo(() => {
    return selectedProductIds.map((productId) => {
      const product = productById.get(productId);
      const allVariants = variantsByProduct[productId] ?? [];
      const visibleVariants = keyword
        ? allVariants.filter((variant) => {
            const summary = formatVariantSummary(variant).toLowerCase();
            return (
              variant.sku.toLowerCase().includes(keyword) ||
              summary.includes(keyword) ||
              (product?.name.toLowerCase().includes(keyword) ?? false)
            );
          })
        : allVariants;
      return {
        productId,
        productName: product?.name ?? `Sản phẩm #${productId}`,
        loading: loadingProductIds.includes(productId),
        allVariants,
        visibleVariants,
      };
    });
  }, [selectedProductIds, productById, variantsByProduct, keyword, loadingProductIds]);

  function toggleVariant(variantId: number) {
    const exists = selectedVariantIds.includes(variantId);
    const next = exists
      ? selectedVariantIds.filter((id) => id !== variantId)
      : [...selectedVariantIds, variantId];
    onChange(next);
  }

  function selectAllForProduct(variants: AdminVariant[]) {
    const ids = variants.map((variant) => variant.id);
    onChange(Array.from(new Set([...selectedVariantIds, ...ids])));
  }

  function clearForProduct(variants: AdminVariant[]) {
    const remove = new Set(variants.map((variant) => variant.id));
    onChange(selectedVariantIds.filter((id) => !remove.has(id)));
  }

  if (selectedProductIds.length === 0) {
    return null;
  }

  const isLoadingAny = loadingProductIds.some((id) => selectedProductIds.includes(id));

  return (
    <div className="rounded-md border border-border bg-bg-subtle/60">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
        <button
          type="button"
          disabled={disabled}
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex min-h-9 items-center gap-2 text-left text-body-sm font-medium text-fg focus-visible:outline-2 focus-visible:outline-brand-600"
        >
          {expanded ? (
            <ChevronDown aria-hidden className="size-4 text-fg-muted" />
          ) : (
            <ChevronRight aria-hidden className="size-4 text-fg-muted" />
          )}
          <Layers3 aria-hidden className="size-4 text-brand-600" />
          <span>Giới hạn theo SKU cụ thể (tùy chọn)</span>
        </button>

        <div className="flex items-center gap-2">
          <span
            className={cn(
              "inline-flex h-6 items-center rounded-full px-2.5 text-caption font-medium tabular-nums",
              selectedVariantIds.length > 0
                ? "bg-brand-50 text-brand-700"
                : "bg-navy-50 text-navy-700",
            )}
          >
            {selectedVariantIds.length > 0
              ? `Đang chọn ${selectedVariantIds.length} SKU`
              : "Tất cả SKU"}
          </span>
          {selectedVariantIds.length > 0 ? (
            <StoreButton
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={() => onChange([])}
              className="h-7 px-2 text-caption"
            >
              <X aria-hidden className="size-3.5" />
              Áp dụng mọi SKU
            </StoreButton>
          ) : null}
        </div>
      </div>

      {expanded ? (
        <div className="border-t border-border bg-bg p-3 space-y-3">
          <p className="text-caption text-fg-muted">
            {hint ??
              "Để trống nếu muốn áp dụng cho toàn bộ biến thể của các sản phẩm đã chọn. Chọn một hoặc nhiều SKU bên dưới để thu hẹp phạm vi áp dụng."}
          </p>

          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted"
            />
            <input
              type="search"
              aria-label="Tìm SKU trong các sản phẩm đã chọn"
              placeholder="Lọc theo mã SKU, màu sắc, kích cỡ…"
              value={skuQuery}
              disabled={disabled}
              onChange={(event) => setSkuQuery(event.target.value)}
              className="h-9 w-full rounded-sm border border-border bg-bg pl-9 pr-3 text-body-sm text-fg placeholder:text-fg-muted focus-visible:outline-2 focus-visible:outline-brand-600"
            />
          </div>

          {loadError ? (
            <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-caption text-danger-600">
              {loadError}
            </p>
          ) : null}

          {isLoadingAny && groupedVariants.every((g) => g.allVariants.length === 0) ? (
            <div className="flex items-center justify-center gap-2 py-6 text-body-sm text-fg-muted">
              <Loader2 aria-hidden className="size-4 animate-spin" />
              <span>Đang tải danh sách SKU…</span>
            </div>
          ) : (
            <div className="max-h-60 space-y-2.5 overflow-y-auto pr-1">
              {groupedVariants.map((group) => {
                const selectedInGroup = group.allVariants.filter((v) =>
                  selectedVariantIds.includes(v.id),
                ).length;

                return (
                  <div
                    key={group.productId}
                    className="overflow-hidden rounded-md border border-border"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg-subtle px-3 py-2">
                      <div className="min-w-0">
                        <span className="text-caption font-semibold text-navy-900">
                          {group.productName}
                        </span>
                        <span className="ml-2 text-caption tabular-nums text-fg-muted">
                          ({selectedInGroup}/{group.allVariants.length} SKU)
                        </span>
                      </div>
                      {group.allVariants.length > 0 ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => selectAllForProduct(group.allVariants)}
                            className="text-caption font-medium text-brand-600 hover:underline disabled:opacity-50"
                          >
                            Chọn hết
                          </button>
                          {selectedInGroup > 0 ? (
                            <>
                              <span className="text-fg-muted">·</span>
                              <button
                                type="button"
                                disabled={disabled}
                                onClick={() => clearForProduct(group.allVariants)}
                                className="text-caption text-fg-muted hover:text-fg hover:underline disabled:opacity-50"
                              >
                                Bỏ chọn
                              </button>
                            </>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    {group.loading ? (
                      <div className="flex items-center gap-2 px-3 py-3 text-caption text-fg-muted">
                        <Loader2 aria-hidden className="size-3.5 animate-spin" />
                        <span>Đang tải SKU…</span>
                      </div>
                    ) : group.visibleVariants.length === 0 ? (
                      <p className="px-3 py-3 text-caption text-fg-muted">
                        {group.allVariants.length === 0
                          ? "Sản phẩm chưa có SKU nào."
                          : "Không có SKU khớp từ khóa."}
                      </p>
                    ) : (
                      <div className="divide-y divide-border bg-bg">
                        {group.visibleVariants.map((variant) => {
                          const checked = selectedVariantIds.includes(variant.id);
                          return (
                            <label
                              key={variant.id}
                              className={cn(
                                "flex min-h-10 cursor-pointer items-center justify-between gap-3 px-3 py-2 text-caption hover:bg-bg-subtle",
                                checked && "bg-brand-50/40",
                              )}
                            >
                              <span className="flex min-w-0 items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  name="variant_ids"
                                  disabled={disabled}
                                  checked={checked}
                                  onChange={() => toggleVariant(variant.id)}
                                  className="size-4 shrink-0 accent-brand-600"
                                />
                                {variant.color_hex ? (
                                  <span
                                    aria-hidden
                                    className="size-3 shrink-0 rounded-full border border-border"
                                    style={{ backgroundColor: variant.color_hex }}
                                  />
                                ) : null}
                                <span className="min-w-0">
                                  <span className="block truncate font-mono font-semibold text-fg">
                                    {variant.sku}
                                  </span>
                                  <span className="block truncate text-fg-muted">
                                    {formatVariantSummary(variant)}
                                    {!variant.is_active ? " · Ngừng bán" : ""}
                                  </span>
                                </span>
                              </span>

                              <span className="shrink-0 font-medium tabular-nums text-fg-muted">
                                {formatVnd(variant.unit_price_minor)}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="border-t border-border bg-danger-50 px-3 py-2 text-caption text-danger-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
