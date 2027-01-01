"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Image from "next/image";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bike,
  CheckCircle2,
  ImagePlus,
  Layers,
  LoaderCircle,
  Package,
  Palette,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { StoreButton } from "@/components/storefront/button";
import { StoreField, storeInputClasses } from "@/components/storefront/form-field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { adminApi, ApiRequestError } from "@/lib/api";
import { listAdminCategories } from "@/lib/api/admin-categories";
import { slugifyCategoryName, type AdminCategory } from "@/lib/admin-category";
import { MAX_PRODUCT_IMAGES, validateImageFile } from "@/lib/admin-product";
import {
  AXIS_PRESETS,
  MAX_AXES,
  MAX_VARIANT_IMAGES,
  MAX_VARIANT_COMBINATIONS,
  applyBulkVariantUpdate,
  applyColorImagesToVariants,
  buildAtomicProductPayload,
  createEmptyProductDraft,
  estimateCombinationCount,
  filterCategoriesForProductType,
  generateSkuForOptions,
  generateVariantCombinations,
  getColorFromOptions,
  hydrateDraftFromEditorData,
  hydrateDraftFromLegacy,
  isCategoryCompatibleWithProductType,
  mergeCategoryAttributesIntoDraft,
  pickNextUnusedOptions,
  validateAtomicProductDraft,
  productEditorSaveError,
  type AtomicProductValidation,
  type AtomicProductDraft,
  type EditorVariantRow,
} from "@/lib/admin-product-editor";
import { formatVnd } from "@/lib/format";
import type {
  AdminOption,
  AdminProduct,
  AdminProductEditorData,
  AdminVariant,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  COLOR_AXIS_NAME,
  isColorAxisName,
  resolveColorHex,
} from "@/lib/variant-options";

const ROWS_PER_PAGE = 25;
const countFormat = new Intl.NumberFormat("vi-VN");

async function fetchAllCategories(): Promise<AdminCategory[]> {
  const first = await listAdminCategories(1, 100);
  const items: AdminCategory[] = [...first.items];
  const pages = Math.ceil(first.total / first.page_size);
  for (let page = 2; page <= pages; page++) {
    const next = await listAdminCategories(page, first.page_size);
    items.push(...next.items);
  }
  return items;
}

async function uploadImageFiles(files: File[]): Promise<string[]> {
  if (!files.length) return [];
  const formData = new FormData();
  for (const file of files) {
    const validation = validateImageFile(file);
    if (validation) throw new Error(validation);
    formData.append("files", file);
  }
  if (files.reduce((total, file) => total + file.size, 0) > 25 * 1024 * 1024) {
    throw new Error("Tổng dung lượng mỗi lần tải tối đa 25 MB.");
  }
  return adminApi.post<string[]>("products/photos", formData);
}

export function ProductEditor({
  product,
  onClose,
  onSaved,
}: {
  product: AdminProduct | null;
  onClose: () => void;
  onSaved: (saved: { id?: number; name: string }) => void;
}) {
  const isEditing = product !== null;
  const [draft, setDraft] = useState<AtomicProductDraft>(() => createEmptyProductDraft());
  const [customSlug, setCustomSlug] = useState(isEditing);
  const [options, setOptions] = useState<{ categories: AdminCategory[]; brands: AdminOption[] } | null>(
    null,
  );
  const [loadingEditor, setLoadingEditor] = useState(isEditing);
  const [loadError, setLoadError] = useState("");
  const [legacyFallbackNotice, setLegacyFallbackNotice] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);

  const [axisInputText, setAxisInputText] = useState<Record<string, string>>({});
  const [selectedVariantKeys, setSelectedVariantKeys] = useState<Set<string>>(() => new Set());
  const [variantSearch, setVariantSearch] = useState("");
  const [variantColorFilter, setVariantColorFilter] = useState("");
  const [variantPage, setVariantPage] = useState(1);

  const [bulkPrice, setBulkPrice] = useState("");
  const [bulkStock, setBulkStock] = useState("");
  const [bulkActive, setBulkActive] = useState<"keep" | "active" | "inactive">("keep");
  const [bulkScope, setBulkScope] = useState<"all" | "selected" | "filtered">("all");

  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [versionConflict, setVersionConflict] = useState(false);
  const [showValidation, setShowValidation] = useState(false);
  const [saveValidation, setSaveValidation] = useState<{
    draft: AtomicProductDraft;
    result: AtomicProductValidation;
  } | null>(null);

  const productFileInputRef = useRef<HTMLInputElement | null>(null);
  const formScrollRef = useRef<HTMLFormElement | null>(null);
  const workspaceScrollRef = useRef<HTMLDivElement | null>(null);
  const basicRef = useRef<HTMLElement | null>(null);
  const axesRef = useRef<HTMLElement | null>(null);
  const variantsRef = useRef<HTMLElement | null>(null);

  // Load categories, brands, and (on edit) GET /admin/products/{id}/editor
  useEffect(() => {
    let active = true;
    async function load() {
      setLoadError("");
      setLegacyFallbackNotice("");
      if (isEditing) setLoadingEditor(true);
      try {
        const [categories, brands] = await Promise.all([
          fetchAllCategories(),
          adminApi.get<AdminOption[]>("brands"),
        ]);
        if (!active) return;
        setOptions({ categories, brands });

        if (product) {
          try {
            const editorData = await adminApi.get<AdminProductEditorData>(
              `products/${product.id}/editor`,
            );
            if (!active) return;
            setDraft(hydrateDraftFromEditorData(editorData));
            setCustomSlug(true);
            setVersionConflict(false);
            setSubmitError("");
            setSaveValidation(null);
          } catch (cause) {
            if (!active) return;
            if (cause instanceof ApiRequestError && [404, 405, 501].includes(cause.status)) {
              const legacyVariants = await adminApi.get<AdminVariant[]>(
                `products/${product.id}/variants`,
              );
              if (!active) return;
              setDraft(hydrateDraftFromLegacy(product, legacyVariants));
              setCustomSlug(true);
              setLegacyFallbackNotice(
                "Backend chưa mở GET /admin/products/{id}/editor — đang tải tạm từ API cũ.",
              );
            } else {
              throw cause;
            }
          }
        }
      } catch (cause) {
        if (active) {
          setLoadError(
            cause instanceof Error
              ? cause.message
              : "Không tải được dữ liệu trình chỉnh sửa sản phẩm.",
          );
        }
      } finally {
        if (active) setLoadingEditor(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [isEditing, product, loadAttempt]);

  const localValidation = useMemo(
    () => validateAtomicProductDraft(draft, options?.categories),
    [draft, options],
  );
  const validation = saveValidation?.draft === draft ? saveValidation.result : localValidation;
  const categoryChoices = useMemo(
    () =>
      filterCategoriesForProductType(
        options?.categories ?? (product ? [product.category] : []),
        draft.product_type,
        draft.category_id,
      ),
    [options, product, draft.product_type, draft.category_id],
  );
  const hasCategoryMismatch = categoryChoices.some(
    (c) => String(c.id) === draft.category_id && c.mismatched,
  );
  const estimatedCombos = useMemo(() => estimateCombinationCount(draft.axes), [draft.axes]);

  // Distinct color values discovered from the color axis or current variants
  const colorValues = useMemo(() => {
    const set = new Set<string>();
    for (const axis of draft.axes) {
      if (isColorAxisName(axis.name)) {
        for (const val of axis.values) {
          if (val.trim()) set.add(val.trim());
        }
      }
    }
    for (const row of draft.variants) {
      const c = getColorFromOptions(row.options);
      if (c) set.add(c);
    }
    return [...set];
  }, [draft.axes, draft.variants]);

  const filteredVariants = useMemo(() => {
    const q = variantSearch.trim().toLowerCase();
    return draft.variants.filter((row) => {
      if (variantColorFilter) {
        const c = getColorFromOptions(row.options);
        if (c !== variantColorFilter) return false;
      }
      if (!q) return true;
      if (row.sku.toLowerCase().includes(q)) return true;
      return Object.entries(row.options).some(
        ([k, v]) => k.toLowerCase().includes(q) || v.toLowerCase().includes(q),
      );
    });
  }, [draft.variants, variantSearch, variantColorFilter]);

  const totalVariantPages = Math.max(1, Math.ceil(filteredVariants.length / ROWS_PER_PAGE));
  const safeVariantPage = Math.min(variantPage, totalVariantPages);
  const pagedVariants = filteredVariants.slice(
    (safeVariantPage - 1) * ROWS_PER_PAGE,
    safeVariantPage * ROWS_PER_PAGE,
  );

  // Side panel live stats
  const sideStats = useMemo(() => {
    const activeCount = draft.variants.filter((v) => v.is_active).length;
    const totalStock = draft.variants.reduce((sum, v) => {
      const n = Number(v.on_hand);
      return sum + (Number.isFinite(n) && n > 0 ? n : 0);
    }, 0);
    const prices = draft.variants
      .map((v) => v.unit_price_minor.trim())
      .filter((s) => /^\d+$/.test(s))
      .map(Number)
      .filter((n) => Number.isSafeInteger(n) && n >= 0);
    const minPrice = prices.length ? Math.min(...prices) : null;
    const maxPrice = prices.length ? Math.max(...prices) : null;
    const previewImage =
      draft.image_urls[0] ||
      draft.variants.find((v) => v.image_urls.length > 0)?.image_urls[0] ||
      null;
    return { activeCount, totalStock, minPrice, maxPrice, previewImage };
  }, [draft.image_urls, draft.variants]);

  const busy = saving || uploadingTarget !== null || loadingEditor || Boolean(loadError);

  function updateField<K extends keyof AtomicProductDraft>(key: K, value: AtomicProductDraft[K]) {
    setDraft((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "name" && !customSlug && typeof value === "string") {
        next.slug = slugifyCategoryName(value);
      }
      if (
        key === "product_type" &&
        (value === "bicycle" || value === "accessory") &&
        prev.category_id
      ) {
        const currentCategory = options?.categories.find((c) => String(c.id) === prev.category_id);
        if (currentCategory && !isCategoryCompatibleWithProductType(currentCategory, value)) {
          next.category_id = "";
        }
      }
      return next;
    });
    if (key === "slug") setCustomSlug(true);
    setSubmitError("");
  }

  // Axis helpers
  function addAxis(presetName = "") {
    if (draft.axes.length >= MAX_AXES) {
      toast.error(`Tối đa ${MAX_AXES} nhóm phân loại cho mỗi sản phẩm.`);
      return;
    }
    const cleanPreset = presetName.trim();
    if (
      cleanPreset &&
      draft.axes.some((a) => a.name.trim().toLowerCase() === cleanPreset.toLowerCase())
    ) {
      toast.info(`Nhóm phân loại “${cleanPreset}” đã tồn tại.`);
      return;
    }
    const id = `axis-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setDraft((prev) => ({
      ...prev,
      axes: [...prev.axes, { id, name: cleanPreset, values: [] }],
    }));
  }

  function renameAxis(axisId: string, nextName: string) {
    setDraft((prev) => ({
      ...prev,
      axes: prev.axes.map((a) => (a.id === axisId ? { ...a, name: nextName } : a)),
    }));
  }

  function removeAxis(axisId: string) {
    setDraft((prev) => ({
      ...prev,
      axes: prev.axes.filter((a) => a.id !== axisId),
    }));
  }

  function addAxisValues(axisId: string, rawText: string) {
    const tokens = rawText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;

    setDraft((prev) => {
      const nextColorMeta = { ...prev.colorMeta };
      const nextAxes = prev.axes.map((axis) => {
        if (axis.id !== axisId) return axis;
        const existingLower = new Set(axis.values.map((v) => v.toLowerCase()));
        const appended: string[] = [];
        for (const token of tokens) {
          if (!existingLower.has(token.toLowerCase())) {
            existingLower.add(token.toLowerCase());
            appended.push(token);
            if (isColorAxisName(axis.name) && !nextColorMeta[token]) {
              nextColorMeta[token] = { hex: resolveColorHex(token), image_urls: [] };
            }
          }
        }
        return appended.length ? { ...axis, values: [...axis.values, ...appended] } : axis;
      });
      return { ...prev, axes: nextAxes, colorMeta: nextColorMeta };
    });
    setAxisInputText((prev) => ({ ...prev, [axisId]: "" }));
  }

  function removeAxisValue(axisId: string, valueToRemove: string) {
    setDraft((prev) => ({
      ...prev,
      axes: prev.axes.map((axis) =>
        axis.id === axisId
          ? { ...axis, values: axis.values.filter((v) => v !== valueToRemove) }
          : axis,
      ),
    }));
  }

  function handleAxisInputKeyDown(axisId: string, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addAxisValues(axisId, axisInputText[axisId] ?? "");
    }
  }

  function handleGenerateCombinations() {
    const result = generateVariantCombinations({
      axes: draft.axes,
      existingVariants: draft.variants,
      existingDeletedIds: draft.deleted_variant_ids,
      productSlug: draft.slug || slugifyCategoryName(draft.name) || "cyclego",
      defaultPriceMinor: draft.default_price_minor || "0",
      defaultOnHand: draft.default_on_hand || "0",
      colorMeta: draft.colorMeta,
    });

    if (!result.ok) {
      toast.error(result.message);
      return;
    }

    setDraft((prev) => ({
      ...prev,
      variants: result.variants,
      deleted_variant_ids: result.deleted_variant_ids,
    }));
    setSelectedVariantKeys(new Set());
    setVariantPage(1);
    toast.success(
      `Đã tạo ${result.variants.length} biến thể (${result.preservedCount} SKU cũ được giữ nguyên ID, ${result.createdCount} SKU mới).`,
    );
  }

  function handleAddManualVariant() {
    if (draft.variants.length >= MAX_VARIANT_COMBINATIONS) {
      toast.error(`Đã đạt giới hạn tối đa ${MAX_VARIANT_COMBINATIONS} biến thể.`);
      return;
    }
    const usedSkus = new Set(draft.variants.map((v) => v.sku.trim().toUpperCase()));
    const { options: optionsMap, exhausted } = pickNextUnusedOptions(draft.axes, draft.variants);
    if (exhausted) {
      toast.info("Tất cả tổ hợp hiện có đã được tạo. Hãy thêm giá trị mới hoặc chỉnh phân loại trực tiếp trong bảng.");
    }
    const colorVal = getColorFromOptions(optionsMap);
    const sku = generateSkuForOptions(
      draft.slug || slugifyCategoryName(draft.name) || "cyclego",
      optionsMap,
      usedSkus,
      draft.variants.length + 1,
    );
    const nextRow: EditorVariantRow = {
      localKey: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sku,
      options: optionsMap,
      color_hex: colorVal ? draft.colorMeta[colorVal]?.hex ?? resolveColorHex(colorVal) : null,
      image_urls: colorVal ? [...(draft.colorMeta[colorVal]?.image_urls ?? [])] : [],
      unit_price_minor: draft.default_price_minor.trim(),
      on_hand: draft.default_on_hand.trim() || "0",
      is_active: true,
    };
    setDraft((prev) => ({ ...prev, variants: [...prev.variants, nextRow] }));
  }

  function updateVariantRow(localKey: string, patch: Partial<EditorVariantRow>) {
    setDraft((prev) => ({
      ...prev,
      variants: prev.variants.map((row) =>
        row.localKey === localKey ? { ...row, ...patch } : row,
      ),
    }));
  }

  function removeVariantRow(row: EditorVariantRow) {
    setDraft((prev) => ({
      ...prev,
      variants: prev.variants.filter((item) => item.localKey !== row.localKey),
      deleted_variant_ids:
        row.id !== undefined && !prev.deleted_variant_ids.includes(row.id)
          ? [...prev.deleted_variant_ids, row.id]
          : prev.deleted_variant_ids,
    }));
    setSelectedVariantKeys((prev) => {
      const next = new Set(prev);
      next.delete(row.localKey);
      return next;
    });
  }

  function handleBulkApply() {
    if (draft.variants.length === 0) return;
    if (!bulkPrice.trim() && !bulkStock.trim() && bulkActive === "keep") {
      toast.info("Nhập giá, tồn kho hoặc chọn trạng thái trước khi áp dụng hàng loạt.");
      return;
    }
    if (bulkPrice.trim() && !/^\d+$/.test(bulkPrice.trim())) {
      toast.error("Giá hàng loạt phải là số nguyên VND ≥ 0.");
      return;
    }
    if (bulkStock.trim() && !/^\d+$/.test(bulkStock.trim())) {
      toast.error("Tồn kho hàng loạt phải là số nguyên ≥ 0.");
      return;
    }

    let targetKeys: Set<string> | null = null;
    if (bulkScope === "selected") {
      if (selectedVariantKeys.size === 0) {
        toast.info("Chưa chọn biến thể nào để áp dụng.");
        return;
      }
      targetKeys = selectedVariantKeys;
    } else if (bulkScope === "filtered") {
      targetKeys = new Set(filteredVariants.map((v) => v.localKey));
      if (targetKeys.size === 0) {
        toast.info("Không có biến thể khớp bộ lọc để cập nhật.");
        return;
      }
    }

    const updatedCount = targetKeys ? targetKeys.size : draft.variants.length;
    setDraft((prev) => ({
      ...prev,
      variants: applyBulkVariantUpdate(prev.variants, targetKeys, {
        unit_price_minor: bulkPrice.trim() || undefined,
        on_hand: bulkStock.trim() || undefined,
        is_active: bulkActive === "keep" ? undefined : bulkActive === "active",
      }),
    }));
    toast.success(`Đã áp dụng hàng loạt cho ${updatedCount} biến thể.`);
  }

  // Upload product-level images
  async function handleProductImagesUpload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length || uploadingTarget) return;
    const remaining = MAX_PRODUCT_IMAGES - draft.image_urls.length;
    if (files.length > remaining) {
      toast.error(`Mỗi sản phẩm tối đa ${MAX_PRODUCT_IMAGES} ảnh chung.`);
      return;
    }
    setUploadingTarget("product");
    try {
      const urls = await uploadImageFiles(files);
      setDraft((prev) => ({ ...prev, image_urls: [...prev.image_urls, ...urls] }));
      toast.success(`Đã tải lên ${urls.length} ảnh sản phẩm.`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Tải ảnh sản phẩm thất bại.");
    } finally {
      setUploadingTarget(null);
    }
  }

  // Upload per-color images and apply to all matching SKUs
  async function handleColorImagesUpload(colorValue: string, files: File[]) {
    if (!files.length || uploadingTarget) return;
    const imageCount = Math.max(
      draft.colorMeta[colorValue]?.image_urls.length ?? 0,
      ...draft.variants.filter((row) => getColorFromOptions(row.options) === colorValue)
        .map((row) => row.image_urls.length),
    );
    if (imageCount + files.length > MAX_VARIANT_IMAGES) {
      toast.error(`Mỗi SKU tối đa ${MAX_VARIANT_IMAGES} ảnh. Xóa bớt ảnh hoặc chọn ít tệp hơn.`);
      return;
    }
    setUploadingTarget(`color:${colorValue}`);
    try {
      const urls = await uploadImageFiles(files);
      setDraft((prev) => {
        const currentMeta = prev.colorMeta[colorValue] ?? {
          hex: resolveColorHex(colorValue),
          image_urls: [],
        };
        const mergedUrls = [...new Set([...currentMeta.image_urls, ...urls])];
        return {
          ...prev,
          colorMeta: {
            ...prev.colorMeta,
            [colorValue]: { ...currentMeta, image_urls: mergedUrls },
          },
          variants: applyColorImagesToVariants(prev.variants, colorValue, mergedUrls, currentMeta.hex, currentMeta.image_urls),
        };
      });
      toast.success(`Đã tải ảnh màu “${colorValue}” và đồng bộ vào các SKU cùng màu.`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Tải ảnh theo màu thất bại.");
    } finally {
      setUploadingTarget(null);
    }
  }

  function updateColorHex(colorValue: string, hex: string) {
    setDraft((prev) => {
      const currentMeta = prev.colorMeta[colorValue] ?? { hex, image_urls: [] };
      return {
        ...prev,
        colorMeta: { ...prev.colorMeta, [colorValue]: { ...currentMeta, hex } },
        variants: prev.variants.map((row) =>
          getColorFromOptions(row.options) === colorValue ? { ...row, color_hex: hex } : row,
        ),
      };
    });
  }

  function removeColorImage(colorValue: string, urlToRemove: string) {
    setDraft((prev) => {
      const currentMeta = prev.colorMeta[colorValue];
      if (!currentMeta) return prev;
      const nextUrls = currentMeta.image_urls.filter((u) => u !== urlToRemove);
      return {
        ...prev,
        colorMeta: { ...prev.colorMeta, [colorValue]: { ...currentMeta, image_urls: nextUrls } },
        variants: applyColorImagesToVariants(prev.variants, colorValue, nextUrls, currentMeta.hex, currentMeta.image_urls),
      };
    });
  }

  // Upload per-SKU image
  async function handleSkuImagesUpload(localKey: string, files: File[]) {
    if (!files.length || uploadingTarget) return;
    const row = draft.variants.find((item) => item.localKey === localKey);
    if (!row) return;
    if (row.image_urls.length + files.length > MAX_VARIANT_IMAGES) {
      toast.error(`Mỗi SKU tối đa ${MAX_VARIANT_IMAGES} ảnh.`);
      return;
    }
    setUploadingTarget(`sku:${localKey}`);
    try {
      const urls = await uploadImageFiles(files);
      setDraft((prev) => ({
        ...prev,
        variants: prev.variants.map((row) =>
          row.localKey === localKey
            ? { ...row, image_urls: [...new Set([...row.image_urls, ...urls])] }
            : row,
        ),
      }));
      toast.success(`Đã gắn ${urls.length} ảnh riêng cho SKU.`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Tải ảnh SKU thất bại.");
    } finally {
      setUploadingTarget(null);
    }
  }

  function toggleSelectAllVisible(checked: boolean) {
    setSelectedVariantKeys((prev) => {
      const next = new Set(prev);
      for (const row of pagedVariants) {
        if (checked) next.add(row.localKey);
        else next.delete(row.localKey);
      }
      return next;
    });
  }

  function scrollToSection(target: HTMLElement | null) {
    if (!target) return;
    const workspace = workspaceScrollRef.current;
    const form = formScrollRef.current;
    const container =
      workspace && workspace.scrollHeight > workspace.clientHeight + 1 ? workspace : form;
    if (!container) return;
    const nextTop =
      container.scrollTop +
      target.getBoundingClientRect().top -
      container.getBoundingClientRect().top -
      16;
    container.scrollTo({ top: Math.max(0, nextTop), behavior: "smooth" });
  }

  function revealValidation(result: AtomicProductValidation) {
    const firstInvalidIndex = draft.variants.findIndex((row) => result.variantErrors[row.localKey]);
    if (firstInvalidIndex >= 0) {
      setVariantSearch("");
      setVariantColorFilter("");
      setVariantPage(Math.floor(firstInvalidIndex / ROWS_PER_PAGE) + 1);
      scrollToSection(variantsRef.current);
    } else {
      scrollToSection(basicRef.current);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !options) return;
    setShowValidation(true);
    setSubmitError("");
    setVersionConflict(false);
    setSaveValidation(null);

    if (localValidation.summaryErrors.length > 0) {
      setSubmitError(localValidation.summaryErrors[0]);
      revealValidation(localValidation);
      return;
    }

    const payload = buildAtomicProductPayload(draft, isEditing);
    setSaving(true);
    try {
      const saved = isEditing && product
        ? await adminApi.patch<AdminProduct>(`products/${product.id}/with-variants`, payload)
        : await adminApi.post<AdminProduct>("products/with-variants", payload);
      toast.success(
        isEditing
          ? `Đã lưu sản phẩm “${saved.name}” và ${payload.variants.length} biến thể.`
          : `Đã tạo sản phẩm “${saved.name}” với ${payload.variants.length} biến thể.`,
      );
      onSaved({ id: saved.id, name: saved.name });
    } catch (cause) {
      if (cause instanceof ApiRequestError) {
        const result = productEditorSaveError(cause, draft.variants);
        setVersionConflict(isEditing && result.versionConflict);
        setSubmitError(result.message);
        setSaveValidation({ draft, result });
        if (result.summaryErrors.length > 0) revealValidation(result);
      } else {
        setSubmitError(
          cause instanceof Error ? cause.message : "Không thể lưu sản phẩm và biến thể.",
        );
      }
    } finally {
      setSaving(false);
    }
  }

  const allVisibleSelected =
    pagedVariants.length > 0 && pagedVariants.every((row) => selectedVariantKeys.has(row.localKey));

  const selectedCategory = options?.categories.find((c) => String(c.id) === draft.category_id);
  const selectedCategoryAttributes = selectedCategory?.attributes;
  const hasCategoryAttributes =
    Boolean(selectedCategoryAttributes && Object.keys(selectedCategoryAttributes).length > 0);
  const categoryName =
    selectedCategory?.name ??
    product?.category.name ??
    "Chưa chọn danh mục";
  const brandName =
    options?.brands.find((b) => String(b.id) === draft.brand_id)?.name ??
    product?.brand?.name ??
    "Chưa chọn thương hiệu";

  const checklist = [
    { label: "Tên & đường dẫn hợp lệ", ok: !validation.fields.name && !validation.fields.slug },
    { label: "Đã chọn danh mục", ok: !validation.fields.category_id },
    {
      label: `Biến thể (1–${MAX_VARIANT_COMBINATIONS})`,
      ok: draft.variants.length >= 1 && draft.variants.length <= MAX_VARIANT_COMBINATIONS,
    },
    {
      label: "SKU duy nhất, giá & tồn hợp lệ",
      ok: draft.variants.length > 0 && Object.keys(validation.variantErrors).length === 0,
    },
  ];

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving && !uploadingTarget) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        style={{ width: "min(96vw, 90rem)", height: "min(92dvh, 58rem)" }}
        className="flex max-w-none flex-col gap-0 overflow-clip rounded-2xl border border-border bg-bg p-0 text-fg shadow-md sm:max-w-none"
      >
        {/* Top Dialog Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-bg px-5 py-3.5">
          <DialogHeader className="min-w-0 flex-1 gap-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle className="font-heading text-lg font-bold text-navy-900 sm:text-xl">
                {isEditing ? "Chỉnh sửa sản phẩm & biến thể" : "Tạo sản phẩm mới"}
              </DialogTitle>
              {isEditing && draft.version !== undefined ? (
                <span className="rounded-full bg-navy-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-navy-700">
                  v{draft.version}
                </span>
              ) : null}
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                  draft.is_active
                    ? "bg-success-50 text-success-600"
                    : "bg-neutral-100 text-fg-muted",
                )}
              >
                {draft.is_active ? "Đang mở bán" : "Tạm ẩn"}
              </span>
            </div>
            <DialogDescription className="truncate text-caption text-fg-muted">
              {isEditing
                ? `${product.name} · Lưu nguyên tử thông tin sản phẩm, phân loại đa trục và toàn bộ SKU.`
                : "Thiết lập sản phẩm, sinh tổ hợp phân loại tùy chỉnh (tối đa 500 SKU) và tải ảnh theo màu hoặc từng SKU."}
            </DialogDescription>
          </DialogHeader>

          <div className="flex shrink-0 items-center gap-2">
            {/* Quick Section Jump Pills */}
            <div className="hidden items-center gap-1 rounded-lg border border-border bg-bg-subtle p-1 xl:flex">
              <button
                type="button"
                onClick={() => scrollToSection(basicRef.current)}
                className="rounded-md px-2.5 py-1 text-caption font-medium text-fg-muted hover:bg-bg hover:text-fg"
              >
                1. Thông tin
              </button>
              <button
                type="button"
                onClick={() => scrollToSection(axesRef.current)}
                className="rounded-md px-2.5 py-1 text-caption font-medium text-fg-muted hover:bg-bg hover:text-fg"
              >
                2. Phân loại ({draft.axes.length})
              </button>
              <button
                type="button"
                onClick={() => scrollToSection(variantsRef.current)}
                className="rounded-md px-2.5 py-1 text-caption font-medium text-fg-muted hover:bg-bg hover:text-fg"
              >
                3. Biến thể ({draft.variants.length})
              </button>
            </div>

            <button
              type="button"
              aria-label="Đóng hộp thoại sản phẩm"
              disabled={saving || uploadingTarget !== null}
              onClick={onClose}
              className="grid size-9 place-items-center rounded-lg text-fg-muted hover:bg-bg-subtle hover:text-fg disabled:opacity-50"
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>
        </div>

        {/* Main Split Body: Left Editor + Right ALWAYS-VISIBLE Side Panel */}
        <form
          ref={formScrollRef}
          id="atomic-product-editor-form"
          noValidate
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_336px] lg:overflow-hidden"
        >
          {/* Left Workspace */}
          <div ref={workspaceScrollRef} className="min-h-0 shrink-0 space-y-6 px-5 py-5 lg:overflow-y-auto">
            {loadError ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-600/30 bg-danger-50 p-4 text-body-sm text-danger-600"
              >
                <span className="flex items-center gap-2">
                  <AlertCircle aria-hidden className="size-4 shrink-0" />
                  {loadError}
                </span>
                <StoreButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setLoadAttempt((n) => n + 1)}
                >
                  Thử lại
                </StoreButton>
              </div>
            ) : null}

            {legacyFallbackNotice ? (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-warning-600/25 bg-warning-50 px-4 py-2.5 text-caption text-warning-600"
              >
                <AlertCircle aria-hidden className="size-4 shrink-0" />
                <span>{legacyFallbackNotice}</span>
              </div>
            ) : null}

            {saveValidation?.draft === draft && saveValidation.result.summaryErrors.length > 0 ? (
              <ul role="alert" className="list-inside list-disc rounded-lg bg-danger-50 p-3 text-body-sm text-danger-600">
                {saveValidation.result.summaryErrors.map((message, index) => (
                  <li key={index}>{message}</li>
                ))}
              </ul>
            ) : null}

            {loadingEditor ? (
              <div className="flex items-center justify-center gap-3 py-16 text-body-sm text-fg-muted">
                <LoaderCircle aria-hidden className="size-5 animate-spin text-brand-600" />
                Đang tải dữ liệu sản phẩm và biến thể…
              </div>
            ) : (
              <>
                {/* SECTION 1: BASIC INFO & DESCRIPTION */}
                <section
                  ref={basicRef}
                  aria-label="Thông tin cơ bản sản phẩm"
                  className="space-y-4 rounded-xl border border-border bg-bg p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                    <div>
                      <h3 className="text-body font-semibold text-navy-900">
                        1. Thông tin cơ bản &amp; mô tả
                      </h3>
                      <p className="text-caption text-fg-muted">
                        Tên hiển thị, danh mục, thông số kỹ thuật và bộ ảnh chung.
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 text-caption font-medium text-fg">
                      <Switch
                        checked={draft.is_active}
                        onCheckedChange={(checked) => updateField("is_active", Boolean(checked))}
                        disabled={saving}
                      />
                      <span>Mở bán trên cửa hàng</span>
                    </label>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <StoreField label="Loại sản phẩm" htmlFor="ape-type">
                      <select
                        id="ape-type"
                        value={draft.product_type}
                        disabled={isEditing || saving}
                        onChange={(e) =>
                          updateField("product_type", e.target.value as "bicycle" | "accessory")
                        }
                        className={storeInputClasses}
                      >
                        <option value="bicycle">Xe đạp</option>
                        <option value="accessory">Phụ kiện</option>
                      </select>
                    </StoreField>

                    <StoreField
                      label="Tên sản phẩm"
                      htmlFor="ape-name"
                      required
                      error={showValidation ? validation.fields.name : undefined}
                      errorId="ape-name-err"
                      className="sm:col-span-2"
                    >
                      <input
                        id="ape-name"
                        type="text"
                        maxLength={255}
                        required
                        disabled={saving}
                        value={draft.name}
                        onChange={(e) => updateField("name", e.target.value)}
                        placeholder="VD: Xe đạp trợ lực CycleGo E-Trail Pro"
                        className={storeInputClasses}
                      />
                    </StoreField>

                    <StoreField
                      label="Đường dẫn (slug)"
                      htmlFor="ape-slug"
                      required
                      error={showValidation ? validation.fields.slug : undefined}
                      errorId="ape-slug-err"
                    >
                      <input
                        id="ape-slug"
                        type="text"
                        maxLength={255}
                        spellCheck={false}
                        required
                        disabled={saving}
                        value={draft.slug}
                        onChange={(e) => updateField("slug", e.target.value)}
                        placeholder="cyclego-e-trail-pro"
                        className={cn(storeInputClasses, "font-mono text-body-sm")}
                      />
                    </StoreField>

                    <StoreField
                      label="Danh mục"
                      htmlFor="ape-category"
                      required
                      error={
                        showValidation || hasCategoryMismatch
                          ? validation.fields.category_id
                          : undefined
                      }
                      errorId="ape-cat-err"
                    >
                      <select
                        id="ape-category"
                        value={draft.category_id}
                        disabled={!options || saving}
                        onChange={(e) => updateField("category_id", e.target.value)}
                        className={storeInputClasses}
                      >
                        <option value="">Chọn danh mục…</option>
                        {categoryChoices.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.mismatched ? `${c.name} (lệch loại — hãy chọn lại)` : c.name}
                          </option>
                        ))}
                      </select>
                    </StoreField>

                    <StoreField label="Thương hiệu" htmlFor="ape-brand" error={showValidation ? validation.fields.brand_id : undefined}>
                      <select
                        id="ape-brand"
                        value={draft.brand_id}
                        disabled={!options || saving}
                        onChange={(e) => updateField("brand_id", e.target.value)}
                        className={storeInputClasses}
                      >
                        <option value="">Không chọn thương hiệu</option>
                        {(options?.brands ?? (product?.brand ? [product.brand] : [])).map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </StoreField>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <StoreField
                      label="Mô tả ngắn"
                      htmlFor="ape-short-desc"
                      error={showValidation ? validation.fields.short_description : undefined}
                      hint="Hiển thị tóm tắt trên thẻ sản phẩm và đầu trang chi tiết."
                    >
                      <textarea
                        id="ape-short-desc"
                        rows={3}
                        maxLength={500}
                        disabled={saving}
                        value={draft.short_description}
                        onChange={(e) => updateField("short_description", e.target.value)}
                        placeholder="Khung nhôm 6061 nhẹ, phanh đĩa thủy lực, pin tháo rời…"
                        className={cn(storeInputClasses, "h-auto py-2.5 text-body-sm")}
                      />
                    </StoreField>

                    <StoreField
                      label="Mô tả chi tiết"
                      htmlFor="ape-desc"
                      error={showValidation ? validation.fields.description : undefined}
                      hint="Thông tin nổi bật, hướng dẫn sử dụng và bảo hành."
                    >
                      <textarea
                        id="ape-desc"
                        rows={3}
                        maxLength={10000}
                        disabled={saving}
                        value={draft.description}
                        onChange={(e) => updateField("description", e.target.value)}
                        placeholder="Mô tả chi tiết cấu tạo, trải nghiệm lái, điều kiện bảo hành…"
                        className={cn(storeInputClasses, "h-auto py-2.5 text-body-sm")}
                      />
                    </StoreField>
                  </div>

                  {draft.product_type === "bicycle" ? (
                    <div className="rounded-lg border border-border bg-bg-subtle/60 p-3.5">
                      <p className="mb-3 text-caption font-semibold text-navy-700 uppercase">
                        Thông số xe đạp
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <StoreField label="Chất liệu khung" htmlFor="ape-frame">
                          <input
                            id="ape-frame"
                            maxLength={120}
                            disabled={saving}
                            value={draft.frame_material}
                            onChange={(e) => updateField("frame_material", e.target.value)}
                            placeholder="Nhôm 6061 / Carbon"
                            className={cn(storeInputClasses, "h-10 text-body-sm")}
                          />
                        </StoreField>
                        <StoreField label="Loại phanh" htmlFor="ape-brake">
                          <input
                            id="ape-brake"
                            maxLength={120}
                            disabled={saving}
                            value={draft.brake_type}
                            onChange={(e) => updateField("brake_type", e.target.value)}
                            placeholder="Phanh đĩa thủy lực"
                            className={cn(storeInputClasses, "h-10 text-body-sm")}
                          />
                        </StoreField>
                        <StoreField
                          label="Cỡ bánh (inch)"
                          htmlFor="ape-wheel"
                          error={showValidation ? validation.fields.wheel_size_inches : undefined}
                        >
                          <input
                            id="ape-wheel"
                            inputMode="decimal"
                            disabled={saving}
                            value={draft.wheel_size_inches}
                            onChange={(e) => updateField("wheel_size_inches", e.target.value)}
                            placeholder="27.5"
                            className={cn(storeInputClasses, "h-10 text-body-sm tabular-nums")}
                          />
                        </StoreField>
                        <StoreField
                          label="Số tốc độ"
                          htmlFor="ape-gears"
                          error={showValidation ? validation.fields.gear_count : undefined}
                        >
                          <input
                            id="ape-gears"
                            inputMode="numeric"
                            disabled={saving}
                            value={draft.gear_count}
                            onChange={(e) => updateField("gear_count", e.target.value)}
                            placeholder="12"
                            className={cn(storeInputClasses, "h-10 text-body-sm tabular-nums")}
                          />
                        </StoreField>
                      </div>
                    </div>
                  ) : null}

                  {/* Product-level gallery upload */}
                  <div className="space-y-2.5 border-t border-border pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-body-sm font-medium text-navy-900">
                          Ảnh chung của sản phẩm ({draft.image_urls.length}/{MAX_PRODUCT_IMAGES})
                        </p>
                        <p className="text-caption text-fg-muted">
                          Hỗ trợ JPG, PNG, WebP ≤ 5 MB. Ảnh riêng theo màu chỉnh ở bảng bên phải.
                        </p>
                      </div>
                      <input
                        ref={productFileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        className="sr-only"
                        onChange={(e) => void handleProductImagesUpload(e)}
                      />
                      <StoreButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        loading={uploadingTarget === "product"}
                        disabled={busy || draft.image_urls.length >= MAX_PRODUCT_IMAGES}
                        onClick={() => productFileInputRef.current?.click()}
                      >
                        <Upload aria-hidden className="size-3.5" />
                        Tải ảnh sản phẩm
                      </StoreButton>
                    </div>

                    {draft.image_urls.length > 0 ? (
                      <ul className="flex flex-wrap gap-2.5">
                        {draft.image_urls.map((url, idx) => (
                          <li
                            key={`${url}-${idx}`}
                            className="group relative size-20 overflow-hidden rounded-lg border border-border bg-bg-subtle"
                          >
                            <Image
                              src={url}
                              alt={`Ảnh sản phẩm ${idx + 1}`}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                            {idx === 0 ? (
                              <span className="absolute bottom-1 left-1 rounded bg-navy-900/85 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                Chính
                              </span>
                            ) : null}
                            <div className="absolute top-1 left-1 flex rounded-md bg-bg/90">
                              {[-1, 1].map((delta) => {
                                const next = idx + delta;
                                if (next < 0 || next >= draft.image_urls.length) return null;
                                const Arrow = delta < 0 ? ArrowLeft : ArrowRight;
                                return (
                                  <button
                                    key={delta}
                                    type="button"
                                    disabled={busy}
                                    aria-label={`Chuyển ảnh ${idx + 1} sang ${delta < 0 ? "trái" : "phải"}`}
                                    className="grid size-6 place-items-center rounded-md hover:bg-bg-subtle"
                                    onClick={() => {
                                      const images = [...draft.image_urls];
                                      [images[idx], images[next]] = [images[next], images[idx]];
                                      updateField("image_urls", images);
                                    }}
                                  >
                                    <Arrow aria-hidden className="size-4" />
                                  </button>
                                );
                              })}
                            </div>
                            <button
                              type="button"
                              aria-label={`Xóa ảnh ${idx + 1}`}
                              onClick={() =>
                                updateField(
                                  "image_urls",
                                  draft.image_urls.filter((_, i) => i !== idx),
                                )
                              }
                              className="absolute top-1 right-1 grid size-6 place-items-center rounded-md bg-bg/90 text-danger-600 shadow-xs hover:bg-danger-50"
                            >
                              <Trash2 aria-hidden className="size-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </section>

                {/* SECTION 2: ARBITRARY AXES & COMBINATION GENERATOR */}
                <section
                  ref={axesRef}
                  aria-label="Phân loại đa trục và tạo tổ hợp"
                  className="space-y-4 rounded-xl border border-border bg-bg p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                    <div>
                      <h3 className="flex items-center gap-2 text-body font-semibold text-navy-900">
                        <Layers aria-hidden className="size-4 text-brand-600" />
                        2. Phân loại đa trục &amp; tạo tổ hợp (tối đa {MAX_VARIANT_COMBINATIONS} SKU)
                      </h3>
                      <p className="text-caption text-fg-muted">
                        Thêm các trục bất kỳ (Màu sắc, Size, Pin, Phiên bản…). Khi tạo lại tổ hợp, các SKU trùng cấu hình cũ sẽ được giữ nguyên ID, giá và tồn kho.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {hasCategoryAttributes ? (
                        <StoreButton
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={saving}
                          onClick={() => {
                            setDraft((prev) =>
                              mergeCategoryAttributesIntoDraft(prev, selectedCategoryAttributes),
                            );
                            toast.success(
                              `Đã nạp thuộc tính mặc định từ danh mục “${categoryName}”.`,
                            );
                          }}
                        >
                          <Sparkles aria-hidden className="size-3.5 text-brand-600" />
                          Nạp thuộc tính danh mục
                        </StoreButton>
                      ) : null}
                      <StoreButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={saving || draft.axes.length >= MAX_AXES}
                        onClick={() => addAxis("")}
                      >
                        <Plus aria-hidden className="size-3.5" />
                        Thêm trục tùy chỉnh
                      </StoreButton>
                    </div>
                  </div>

                  {/* Quick Axis Presets */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-caption font-medium text-fg-muted">Thêm nhanh trục:</span>
                    {AXIS_PRESETS.map((preset) => {
                      const exists = draft.axes.some(
                        (a) => a.name.trim().toLowerCase() === preset.name.toLowerCase(),
                      );
                      return (
                        <button
                          key={preset.name}
                          type="button"
                          disabled={exists || saving}
                          onClick={() => addAxis(preset.name)}
                          className={cn(
                            "inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-caption font-medium transition-colors",
                            exists
                              ? "border-border bg-bg-subtle text-fg-muted opacity-55"
                              : "border-brand-200 bg-brand-50 text-brand-900 hover:bg-brand-100",
                          )}
                        >
                          <Plus aria-hidden className="size-3" />
                          {preset.name}
                        </button>
                      );
                    })}
                  </div>

                  {/* Axis cards */}
                  <div className="grid gap-3 md:grid-cols-2">
                    {draft.axes.map((axis, idx) => {
                      const isColor = isColorAxisName(axis.name);
                      const preset = AXIS_PRESETS.find(
                        (p) => p.name.toLowerCase() === axis.name.trim().toLowerCase(),
                      );
                      return (
                        <div
                          key={axis.id}
                          className="space-y-3 rounded-xl border border-border bg-bg-subtle/60 p-3.5"
                        >
                          <div className="flex items-center gap-2">
                            <span className="grid size-6 shrink-0 place-items-center rounded-md bg-navy-50 text-caption font-bold text-navy-700">
                              {idx + 1}
                            </span>
                            <input
                              type="text"
                              value={axis.name}
                              maxLength={60}
                              disabled={saving}
                              aria-label={`Tên trục phân loại ${idx + 1}`}
                              placeholder="Tên phân loại (VD: Màu sắc, Size, Pin…)"
                              onChange={(e) => renameAxis(axis.id, e.target.value)}
                              className={cn(storeInputClasses, "h-9 flex-1 text-body-sm font-semibold")}
                            />
                            <button
                              type="button"
                              aria-label={`Xóa trục ${axis.name || idx + 1}`}
                              disabled={saving}
                              onClick={() => removeAxis(axis.id)}
                              className="grid size-9 shrink-0 place-items-center rounded-md text-fg-muted hover:bg-danger-50 hover:text-danger-600"
                            >
                              <Trash2 aria-hidden className="size-4" />
                            </button>
                          </div>

                          {/* Existing values as chips */}
                          <div className="flex flex-wrap gap-1.5">
                            {axis.values.map((val) => {
                              const hex = isColor
                                ? draft.colorMeta[val]?.hex ?? resolveColorHex(val)
                                : undefined;
                              return (
                                <span
                                  key={val}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-bg px-2.5 py-1 text-caption font-medium text-fg"
                                >
                                  {isColor && hex ? (
                                    <span
                                      aria-hidden
                                      className="size-3 rounded-full ring-1 ring-black/15"
                                      style={{ backgroundColor: hex }}
                                    />
                                  ) : null}
                                  <span>{val}</span>
                                  <button
                                    type="button"
                                    aria-label={`Gỡ giá trị ${val}`}
                                    onClick={() => removeAxisValue(axis.id, val)}
                                    className="rounded-full p-0.5 text-fg-muted hover:bg-danger-50 hover:text-danger-600"
                                  >
                                    <X aria-hidden className="size-3" />
                                  </button>
                                </span>
                              );
                            })}
                          </div>

                          {/* Add value input */}
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={axisInputText[axis.id] ?? ""}
                              disabled={saving}
                              aria-label={`Thêm giá trị cho ${axis.name || "phân loại"}`}
                              placeholder={
                                preset
                                  ? `VD: ${preset.samples.slice(0, 3).join(", ")} (nhấn Enter)`
                                  : "Nhập giá trị, ngăn cách bằng dấu phẩy…"
                              }
                              onChange={(e) =>
                                setAxisInputText((prev) => ({
                                  ...prev,
                                  [axis.id]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => handleAxisInputKeyDown(axis.id, e)}
                              className={cn(storeInputClasses, "h-9 flex-1 text-caption")}
                            />
                            <StoreButton
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => addAxisValues(axis.id, axisInputText[axis.id] ?? "")}
                            >
                              Thêm
                            </StoreButton>
                          </div>

                          {/* Sample quick chips for preset */}
                          {preset ? (
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="text-[11px] text-fg-muted">Gợi ý:</span>
                              {preset.samples
                                .filter(
                                  (sample) =>
                                    !axis.values.some(
                                      (v) => v.toLowerCase() === sample.toLowerCase(),
                                    ),
                                )
                                .slice(0, 5)
                                .map((sample) => (
                                  <button
                                    key={sample}
                                    type="button"
                                    onClick={() => addAxisValues(axis.id, sample)}
                                    className="rounded border border-dashed border-border px-1.5 py-0.5 text-[11px] text-fg-muted hover:border-brand-400 hover:text-brand-700"
                                  >
                                    + {sample}
                                  </button>
                                ))}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>

                  {/* Generator Action Bar */}
                  <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-brand-200/70 bg-brand-50/60 p-3.5">
                    <div className="flex flex-wrap items-end gap-3">
                      <label className="space-y-1">
                        <span className="block text-caption font-medium text-fg-muted">
                          Giá mặc định (VND)
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          inputMode="numeric"
                          value={draft.default_price_minor}
                          onChange={(e) => updateField("default_price_minor", e.target.value)}
                          placeholder="15000000"
                          className={cn(storeInputClasses, "h-9 w-36 text-body-sm tabular-nums")}
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="block text-caption font-medium text-fg-muted">
                          Tồn mặc định
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          inputMode="numeric"
                          value={draft.default_on_hand}
                          onChange={(e) => updateField("default_on_hand", e.target.value)}
                          placeholder="5"
                          className={cn(storeInputClasses, "h-9 w-24 text-body-sm tabular-nums")}
                        />
                      </label>
                      <div className="pb-1.5">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2.5 py-1 text-caption font-semibold tabular-nums",
                            estimatedCombos > MAX_VARIANT_COMBINATIONS
                              ? "bg-danger-50 text-danger-600"
                              : "bg-bg text-navy-900 ring-1 ring-border",
                          )}
                        >
                          Dự kiến: {countFormat.format(estimatedCombos)} / {MAX_VARIANT_COMBINATIONS}{" "}
                          tổ hợp
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <StoreButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={saving || draft.variants.length >= MAX_VARIANT_COMBINATIONS}
                        onClick={handleAddManualVariant}
                      >
                        <Plus aria-hidden className="size-3.5" />
                        Thêm 1 SKU
                      </StoreButton>
                      <StoreButton
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={
                          saving ||
                          estimatedCombos === 0 ||
                          estimatedCombos > MAX_VARIANT_COMBINATIONS
                        }
                        onClick={handleGenerateCombinations}
                      >
                        <Wand2 aria-hidden className="size-3.5" />
                        Tạo tổ hợp biến thể
                      </StoreButton>
                    </div>
                  </div>
                </section>

                {/* SECTION 3: EDITABLE VARIANT TABLE + BULK APPLY */}
                <section
                  ref={variantsRef}
                  aria-label="Bảng biến thể và áp dụng hàng loạt"
                  className="space-y-4 rounded-xl border border-border bg-bg p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-body font-semibold text-navy-900">
                        3. Bảng biến thể ({countFormat.format(draft.variants.length)} SKU)
                      </h3>
                      <p className="text-caption text-fg-muted">
                        Chỉnh trực tiếp SKU, giá bán, tồn kho, trạng thái mở bán và ảnh riêng từng SKU.
                      </p>
                    </div>
                    {showValidation && validation.fields.variants ? (
                      <span role="alert" className="text-caption font-semibold text-danger-600">
                        {validation.fields.variants}
                      </span>
                    ) : null}
                  </div>

                  {/* Bulk Apply Bar */}
                  {draft.variants.length > 0 ? (
                    <div className="flex flex-wrap items-end gap-2.5 rounded-xl border border-border bg-bg-subtle p-3">
                      <label className="space-y-1">
                        <span className="block text-[11px] font-semibold text-fg-muted">
                          Phạm vi áp dụng
                        </span>
                        <select
                          value={bulkScope}
                          onChange={(e) =>
                            setBulkScope(e.target.value as "all" | "selected" | "filtered")
                          }
                          className={cn(storeInputClasses, "h-9 w-40 text-caption")}
                        >
                          <option value="all">Tất cả ({draft.variants.length})</option>
                          <option value="selected">Đã chọn ({selectedVariantKeys.size})</option>
                          <option value="filtered">Đang lọc ({filteredVariants.length})</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="block text-[11px] font-semibold text-fg-muted">
                          Giá hàng loạt (VND)
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          placeholder="Giữ nguyên"
                          value={bulkPrice}
                          onChange={(e) => setBulkPrice(e.target.value)}
                          className={cn(storeInputClasses, "h-9 w-36 text-caption tabular-nums")}
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="block text-[11px] font-semibold text-fg-muted">
                          Tồn hàng loạt
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          placeholder="Giữ nguyên"
                          value={bulkStock}
                          onChange={(e) => setBulkStock(e.target.value)}
                          className={cn(storeInputClasses, "h-9 w-28 px-2.5 text-caption tabular-nums")}
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="block text-[11px] font-semibold text-fg-muted">
                          Trạng thái
                        </span>
                        <select
                          value={bulkActive}
                          onChange={(e) =>
                            setBulkActive(e.target.value as "keep" | "active" | "inactive")
                          }
                          className={cn(storeInputClasses, "h-9 w-32 text-caption")}
                        >
                          <option value="keep">Giữ nguyên</option>
                          <option value="active">Bật bán</option>
                          <option value="inactive">Tạm ẩn</option>
                        </select>
                      </label>
                      <StoreButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={handleBulkApply}
                      >
                        <Sparkles aria-hidden className="size-3.5 text-brand-600" />
                        Áp dụng hàng loạt
                      </StoreButton>
                    </div>
                  ) : null}

                  {/* Variant table search & filter */}
                  {draft.variants.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="relative min-w-48 flex-1">
                        <span className="sr-only">Tìm SKU hoặc phân loại</span>
                        <Search
                          aria-hidden
                          className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-fg-muted"
                        />
                        <input
                          type="search"
                          value={variantSearch}
                          onChange={(e) => {
                            setVariantSearch(e.target.value);
                            setVariantPage(1);
                          }}
                          placeholder="Lọc theo SKU hoặc giá trị phân loại…"
                          className={cn(storeInputClasses, "h-9 pl-8 text-caption")}
                        />
                      </label>
                      {colorValues.length > 0 ? (
                        <select
                          aria-label="Lọc biến thể theo màu sắc"
                          value={variantColorFilter}
                          onChange={(e) => {
                            setVariantColorFilter(e.target.value);
                            setVariantPage(1);
                          }}
                          className={cn(storeInputClasses, "h-9 w-40 text-caption")}
                        >
                          <option value="">Tất cả màu ({colorValues.length})</option>
                          {colorValues.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      ) : null}
                    </div>
                  ) : null}

                  {draft.variants.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-bg-subtle/40 px-4 py-10 text-center">
                      <p className="font-semibold text-navy-900">Chưa có biến thể nào</p>
                      <p className="mt-1 text-caption text-fg-muted">
                        Nhập giá trị vào các trục phân loại ở trên rồi bấm “Tạo tổ hợp biến thể”, hoặc bấm “Thêm 1 SKU” cho sản phẩm đơn lẻ.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="overflow-x-auto rounded-xl border border-border">
                        <table className="w-full border-collapse text-left text-caption">
                          <thead className="border-b border-border bg-bg-subtle text-fg-muted">
                            <tr className="h-10">
                              <th scope="col" className="w-10 px-3">
                                <input
                                  type="checkbox"
                                  aria-label="Chọn tất cả biến thể hiển thị"
                                  checked={allVisibleSelected}
                                  onChange={(e) => toggleSelectAllVisible(e.target.checked)}
                                  className="size-4 accent-brand-600"
                                />
                              </th>
                              <th scope="col" className="min-w-40 px-3 font-semibold">
                                Mã SKU
                              </th>
                              <th scope="col" className="min-w-40 px-3 font-semibold">
                                Phân loại
                              </th>
                              <th scope="col" className="w-36 px-3 font-semibold">
                                Giá bán (VND)
                              </th>
                              <th scope="col" className="w-24 px-3 font-semibold">
                                Tồn kho
                              </th>
                              <th scope="col" className="w-24 px-3 text-center font-semibold">
                                Mở bán
                              </th>
                              <th scope="col" className="w-28 px-3 font-semibold">
                                Ảnh SKU
                              </th>
                              <th scope="col" className="w-12 px-2 text-right font-semibold">
                                Xóa
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {pagedVariants.map((row) => {
                              const rowErr = showValidation
                                ? validation.variantErrors[row.localKey]
                                : undefined;
                              const isSelected = selectedVariantKeys.has(row.localKey);
                              return (
                                <tr
                                  key={row.localKey}
                                  className={cn(
                                    "transition-colors hover:bg-bg-subtle/60",
                                    isSelected && "bg-brand-50/40",
                                  )}
                                >
                                  <td className="px-3 py-2">
                                    <input
                                      type="checkbox"
                                      aria-label={`Chọn SKU ${row.sku}`}
                                      checked={isSelected}
                                      onChange={(e) => {
                                        setSelectedVariantKeys((prev) => {
                                          const next = new Set(prev);
                                          if (e.target.checked) next.add(row.localKey);
                                          else next.delete(row.localKey);
                                          return next;
                                        });
                                      }}
                                      className="size-4 accent-brand-600"
                                    />
                                  </td>
                                  <td className="px-3 py-2">
                                    <div className="space-y-1">
                                      <input
                                        type="text"
                                        maxLength={64}
                                        value={row.sku}
                                        aria-label="Mã SKU"
                                        aria-invalid={Boolean(rowErr?.sku)}
                                        onChange={(e) =>
                                          updateVariantRow(row.localKey, { sku: e.target.value })
                                        }
                                        className={cn(
                                          storeInputClasses,
                                          "h-8 px-2 font-mono text-caption",
                                          rowErr?.sku && "border-danger-600",
                                        )}
                                      />
                                      <div className="flex items-center gap-1.5">
                                        {row.id !== undefined ? (
                                          <span className="rounded bg-navy-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-navy-700">
                                            ID #{row.id}
                                          </span>
                                        ) : (
                                          <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700">
                                            Mới
                                          </span>
                                        )}
                                        {rowErr?.sku ? (
                                          <span className="text-[11px] text-danger-600">
                                            {rowErr.sku}
                                          </span>
                                        ) : null}
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-3 py-2">
                                    <div className="flex flex-wrap gap-1">
                                      {Object.entries(row.options).length > 0 ? (
                                        Object.entries(row.options).map(([axis, value]) => {
                                          const matchingAxis = draft.axes.find(
                                            (a) =>
                                              a.name.trim().normalize("NFC").toLowerCase() ===
                                                axis.trim().normalize("NFC").toLowerCase() ||
                                              (isColorAxisName(a.name) && isColorAxisName(axis)),
                                          );
                                          const choices = matchingAxis
                                            ? [...new Set([value, ...matchingAxis.values.map((v) => v.trim()).filter(Boolean)])]
                                            : [];
                                          const isColor = isColorAxisName(axis);
                                          return (
                                            <span
                                              key={axis}
                                              className="inline-flex items-center gap-1 rounded-md bg-bg-subtle px-2 py-0.5 text-[11px] font-medium text-fg ring-1 ring-border"
                                            >
                                              {isColor && row.color_hex ? (
                                                <span
                                                  aria-hidden
                                                  className="size-2.5 shrink-0 rounded-full ring-1 ring-black/15"
                                                  style={{ backgroundColor: row.color_hex }}
                                                />
                                              ) : null}
                                              <span className="text-fg-muted">{axis}:</span>
                                              {choices.length > 1 ? (
                                                <select
                                                  aria-label={`${axis} cho ${row.sku}`}
                                                  value={value}
                                                  onChange={(e) => {
                                                    const nextVal = e.target.value;
                                                    const nextOptions = { ...row.options, [axis]: nextVal };
                                                    updateVariantRow(row.localKey, {
                                                      options: nextOptions,
                                                      ...(isColor
                                                        ? { color_hex: draft.colorMeta[nextVal]?.hex ?? resolveColorHex(nextVal) }
                                                        : {}),
                                                    });
                                                  }}
                                                  className="max-w-28 bg-transparent font-medium text-fg outline-none focus:text-brand-700"
                                                >
                                                  {choices.map((choice) => (
                                                    <option key={choice} value={choice}>
                                                      {choice}
                                                    </option>
                                                  ))}
                                                </select>
                                              ) : (
                                                <span>{value}</span>
                                              )}
                                            </span>
                                          );
                                        })
                                      ) : (
                                        <span className="text-fg-muted">Mặc định</span>
                                      )}
                                    </div>
                                    {rowErr?.options ? <p className="text-caption text-danger-600">{rowErr.options}</p> : null}
                                  </td>
                                  <td className="px-3 py-2">
                                    <input
                                      type="number"
                                      min="0"
                                      step="1000"
                                      inputMode="numeric"
                                      aria-label={`Giá bán cho ${row.sku}`}
                                      aria-invalid={Boolean(rowErr?.unit_price_minor)}
                                      placeholder="Nhập giá…"
                                      value={row.unit_price_minor}
                                      onChange={(e) =>
                                        updateVariantRow(row.localKey, {
                                          unit_price_minor: e.target.value,
                                        })
                                      }
                                      className={cn(
                                        storeInputClasses,
                                        "h-8 px-2 text-right text-caption tabular-nums",
                                        rowErr?.unit_price_minor && "border-danger-600",
                                      )}
                                    />
                                    {rowErr?.unit_price_minor ? (
                                      <p className="mt-0.5 text-[11px] text-danger-600">
                                        {rowErr.unit_price_minor}
                                      </p>
                                    ) : null}
                                  </td>
                                  <td className="px-3 py-2">
                                    <input
                                      type="number"
                                      min="0"
                                      step="1"
                                      inputMode="numeric"
                                      aria-label={`Tồn kho cho ${row.sku}`}
                                      aria-invalid={Boolean(rowErr?.on_hand)}
                                      value={row.on_hand}
                                      onChange={(e) =>
                                        updateVariantRow(row.localKey, { on_hand: e.target.value })
                                      }
                                      className={cn(
                                        storeInputClasses,
                                        "h-8 px-2 text-right text-caption tabular-nums",
                                        rowErr?.on_hand && "border-danger-600",
                                      )}
                                    />
                                    {row.reserved && row.reserved > 0 ? (
                                      <p className="mt-0.5 text-[10px] text-fg-muted">
                                        Giữ: {row.reserved}
                                      </p>
                                    ) : null}
                                    {rowErr?.on_hand ? (
                                      <p className="mt-0.5 text-[11px] text-danger-600">
                                        {rowErr.on_hand}
                                      </p>
                                    ) : null}
                                  </td>
                                  <td className="px-3 py-2 text-center">
                                    <Switch
                                      aria-label={`Mở bán SKU ${row.sku}`}
                                      checked={row.is_active}
                                      onCheckedChange={(checked) =>
                                        updateVariantRow(row.localKey, {
                                          is_active: Boolean(checked),
                                        })
                                      }
                                    />
                                  </td>
                                  <td className="px-3 py-2">
                                    <SkuImagePopover
                                      row={row}
                                      productGallery={draft.image_urls}
                                      uploading={uploadingTarget === `sku:${row.localKey}`}
                                      onUpload={(files) =>
                                        void handleSkuImagesUpload(row.localKey, files)
                                      }
                                      onChangeUrls={(urls) =>
                                        updateVariantRow(row.localKey, { image_urls: urls })
                                      }
                                    />
                                    {rowErr?.image_urls ? <p className="text-caption text-danger-600">{rowErr.image_urls}</p> : null}
                                  </td>
                                  <td className="px-2 py-2 text-right">
                                    <button
                                      type="button"
                                      aria-label={`Xóa biến thể ${row.sku}`}
                                      onClick={() => removeVariantRow(row)}
                                      className="grid size-8 place-items-center rounded-md text-fg-muted hover:bg-danger-50 hover:text-danger-600"
                                    >
                                      <Trash2 aria-hidden className="size-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {totalVariantPages > 1 ? (
                        <div className="flex items-center justify-between gap-2 text-caption text-fg-muted">
                          <span className="tabular-nums">
                            Hiển thị {(safeVariantPage - 1) * ROWS_PER_PAGE + 1}–
                            {Math.min(safeVariantPage * ROWS_PER_PAGE, filteredVariants.length)} /{" "}
                            {filteredVariants.length} biến thể
                          </span>
                          <div className="flex items-center gap-1.5">
                            <StoreButton
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={safeVariantPage <= 1}
                              onClick={() => setVariantPage((p) => Math.max(1, p - 1))}
                            >
                              Trước
                            </StoreButton>
                            <span className="px-2 tabular-nums">
                              {safeVariantPage} / {totalVariantPages}
                            </span>
                            <StoreButton
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={safeVariantPage >= totalVariantPages}
                              onClick={() =>
                                setVariantPage((p) => Math.min(totalVariantPages, p + 1))
                              }
                            >
                              Sau
                            </StoreButton>
                          </div>
                        </div>
                      ) : null}
                    </>
                  )}
                </section>
              </>
            )}
          </div>

          {/* RIGHT ALWAYS-VISIBLE SIDE PANEL */}
          <aside
            aria-label="Bảng tóm tắt sản phẩm, ảnh theo màu và kiểm tra"
            className="min-h-0 shrink-0 space-y-5 border-t border-border bg-bg-subtle/75 p-4 lg:overflow-y-auto lg:border-t-0 lg:border-l"
          >
            {/* Live Preview Card */}
            <div className="overflow-hidden rounded-xl border border-border bg-bg shadow-2xs">
              <div className="relative aspect-16/10 w-full bg-navy-50">
                {sideStats.previewImage ? (
                  <Image
                    src={sideStats.previewImage}
                    alt={draft.name || "Xem trước sản phẩm"}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-1.5 text-fg-muted">
                    {draft.product_type === "bicycle" ? (
                      <Bike aria-hidden className="size-8 opacity-50" />
                    ) : (
                      <Package aria-hidden className="size-8 opacity-50" />
                    )}
                    <span className="text-caption">Chưa có ảnh xem trước</span>
                  </div>
                )}
                <span className="absolute top-2 left-2 rounded-md bg-navy-900/85 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {draft.product_type === "bicycle" ? "Xe đạp" : "Phụ kiện"}
                </span>
              </div>
              <div className="space-y-1 p-3.5">
                <p className="text-[11px] font-medium text-fg-muted">
                  {categoryName} · {brandName}
                </p>
                <p className="line-clamp-2 font-semibold text-navy-900">
                  {draft.name.trim() || "Tên sản phẩm mới"}
                </p>
                <p className="text-body-sm font-bold text-brand-600 tabular-nums">
                  {sideStats.minPrice === null
                    ? "Chưa có giá"
                    : sideStats.maxPrice !== null && sideStats.maxPrice !== sideStats.minPrice
                      ? `${formatVnd(sideStats.minPrice)} – ${formatVnd(sideStats.maxPrice)}`
                      : formatVnd(sideStats.minPrice)}
                </p>
              </div>
            </div>

            {/* Variant KPIs */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-border bg-bg p-3">
                <p className="text-[11px] text-fg-muted">Biến thể</p>
                <p className="mt-0.5 text-lg font-bold text-navy-900 tabular-nums">
                  {countFormat.format(draft.variants.length)}
                  <span className="text-caption font-normal text-fg-muted">
                    /{MAX_VARIANT_COMBINATIONS}
                  </span>
                </p>
              </div>
              <div className="rounded-xl border border-border bg-bg p-3">
                <p className="text-[11px] text-fg-muted">Đang mở bán</p>
                <p className="mt-0.5 text-lg font-bold text-success-600 tabular-nums">
                  {countFormat.format(sideStats.activeCount)}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-bg p-3">
                <p className="text-[11px] text-fg-muted">Tổng tồn kho</p>
                <p className="mt-0.5 text-lg font-bold text-navy-900 tabular-nums">
                  {countFormat.format(sideStats.totalStock)}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-bg p-3">
                <p className="text-[11px] text-fg-muted">Trục phân loại</p>
                <p className="mt-0.5 text-lg font-bold text-navy-900 tabular-nums">
                  {draft.axes.filter((a) => a.name.trim() && a.values.length > 0).length}
                </p>
              </div>
            </div>

            {draft.deleted_variant_ids.length > 0 ? (
              <div className="rounded-xl border border-warning-600/30 bg-warning-50 p-3 text-caption text-warning-600">
                Đánh dấu xóa/ẩn <strong>{draft.deleted_variant_ids.length}</strong> SKU cũ khi lưu nguyên tử.
              </div>
            ) : null}

            {/* Per-Color Hex & Image Manager */}
            <div className="space-y-3 rounded-xl border border-border bg-bg p-3.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="flex items-center gap-1.5 text-caption font-semibold text-navy-900 uppercase">
                  <Palette aria-hidden className="size-3.5 text-brand-600" />
                  Màu sắc &amp; ảnh theo màu
                </h4>
                <span className="text-[11px] text-fg-muted">{colorValues.length} màu</span>
              </div>

              {colorValues.length === 0 ? (
                <p className="text-caption text-fg-muted">
                  Thêm giá trị vào trục <strong>{COLOR_AXIS_NAME}</strong> để chọn mã màu hex và tải ảnh đồng bộ theo từng màu.
                </p>
              ) : (
                <ul className="space-y-3">
                  {colorValues.map((colorValue) => {
                    const meta = draft.colorMeta[colorValue] ?? {
                      hex: resolveColorHex(colorValue),
                      image_urls: [],
                    };
                    const skuCount = draft.variants.filter(
                      (v) => getColorFromOptions(v.options) === colorValue,
                    ).length;
                    const isUploadingColor = uploadingTarget === `color:${colorValue}`;

                    return (
                      <li
                        key={colorValue}
                        className="space-y-2 rounded-lg border border-border bg-bg-subtle/60 p-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex min-w-0 items-center gap-2">
                            <input
                              type="color"
                              aria-label={`Mã màu hex cho ${colorValue}`}
                              value={meta.hex}
                              onChange={(e) => updateColorHex(colorValue, e.target.value)}
                              className="size-7 shrink-0 cursor-pointer rounded border border-border bg-transparent p-0.5"
                            />
                            <span className="truncate text-caption font-semibold text-navy-900">
                              {colorValue}
                            </span>
                          </label>
                          <span className="shrink-0 font-mono text-[11px] text-fg-muted">
                            {meta.hex} · {skuCount} SKU
                          </span>
                        </div>

                        {meta.image_urls.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {meta.image_urls.map((url) => (
                              <div
                                key={url}
                                className="relative size-12 overflow-hidden rounded-md border border-border bg-bg"
                              >
                                <Image src={url} alt={colorValue} fill unoptimized className="object-cover" />
                                <button
                                  type="button"
                                  aria-label={`Xóa ảnh màu ${colorValue}`}
                                  onClick={() => removeColorImage(colorValue, url)}
                                  className="absolute top-0.5 right-0.5 grid size-4 place-items-center rounded bg-bg/90 text-danger-600"
                                >
                                  <X aria-hidden className="size-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : null}

                        <div className="flex flex-wrap items-center gap-1.5">
                          <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-bg px-2.5 py-1 text-[11px] font-medium text-fg hover:border-brand-400 hover:text-brand-700">
                            {isUploadingColor ? (
                              <LoaderCircle aria-hidden className="size-3 animate-spin" />
                            ) : (
                              <Upload aria-hidden className="size-3" />
                            )}
                            <span>{isUploadingColor ? "Đang tải…" : "Tải ảnh màu"}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              multiple
                              disabled={busy}
                              className="sr-only"
                              onChange={(e) => {
                                const files = Array.from(e.target.files ?? []);
                                e.target.value = "";
                                void handleColorImagesUpload(colorValue, files);
                              }}
                            />
                          </label>
                          {meta.image_urls.length > 0 && skuCount > 0 ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                if (!window.confirm("Thay toàn bộ ảnh của các SKU cùng màu bằng bộ ảnh này?")) return;
                                setDraft((prev) => ({
                                  ...prev,
                                  variants: applyColorImagesToVariants(
                                    prev.variants,
                                    colorValue,
                                    meta.image_urls,
                                    meta.hex,
                                  ),
                                }));
                                toast.success(`Đã áp ảnh màu “${colorValue}” cho ${skuCount} SKU.`);
                              }}
                              className="rounded-md bg-brand-50 px-2 py-1 text-[11px] font-medium text-brand-700 hover:bg-brand-100"
                            >
                              Thay toàn bộ ảnh {skuCount} SKU
                            </button>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Pre-save Checklist */}
            <div className="space-y-2 rounded-xl border border-border bg-bg p-3.5">
              <h4 className="text-caption font-semibold text-navy-900 uppercase">
                Kiểm tra trước khi lưu
              </h4>
              <ul className="space-y-1.5 text-caption">
                {checklist.map((item) => (
                  <li key={item.label} className="flex items-center gap-2">
                    {item.ok ? (
                      <CheckCircle2 aria-hidden className="size-4 shrink-0 text-success-600" />
                    ) : (
                      <AlertCircle aria-hidden className="size-4 shrink-0 text-warning-600" />
                    )}
                    <span className={item.ok ? "text-fg" : "text-fg-muted"}>{item.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </form>

        {/* Sticky Footer */}
        <div className="flex shrink-0 flex-col items-stretch justify-between gap-3 border-t border-border bg-bg px-5 py-3 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            {submitError ? (
              <div
                role="alert"
                className="flex flex-wrap items-center gap-2 text-body-sm text-danger-600"
              >
                <AlertCircle aria-hidden className="size-4 shrink-0" />
                <span className="break-words">{submitError}</span>
                {versionConflict ? (
                  <StoreButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      if (window.confirm("Tải bản mới sẽ thay thế nội dung bạn chưa lưu. Tiếp tục?")) {
                        setLoadAttempt((n) => n + 1);
                      }
                    }}
                  >
                    <RefreshCw aria-hidden className="size-3.5" />
                    Tải lại bản mới nhất
                  </StoreButton>
                ) : null}
              </div>
            ) : (
              <p className="text-caption text-fg-muted">
                Lưu sản phẩm cùng {countFormat.format(draft.variants.length)} biến thể.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <StoreButton
              type="button"
              variant="secondary"
              disabled={saving || uploadingTarget !== null}
              onClick={onClose}
            >
              Hủy
            </StoreButton>
            <StoreButton
              type="submit"
              form="atomic-product-editor-form"
              variant="primary"
              loading={saving}
              disabled={busy || !options}
            >
              {isEditing ? "Lưu thay đổi nguyên tử" : "Tạo sản phẩm & biến thể"}
            </StoreButton>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SkuImagePopover({
  row,
  productGallery,
  uploading,
  onUpload,
  onChangeUrls,
}: {
  row: EditorVariantRow;
  productGallery: string[];
  uploading: boolean;
  onUpload: (files: File[]) => void;
  onChangeUrls: (urls: string[]) => void;
}) {
  const thumb = row.image_urls[0];
  return (
    <Popover>
      <PopoverTrigger className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-bg px-2 text-caption font-medium text-fg hover:border-brand-400">
        {thumb ? (
          <span className="relative size-5 overflow-hidden rounded-xs bg-navy-50">
            <Image src={thumb} alt="" fill unoptimized className="object-cover" />
          </span>
        ) : (
          <ImagePlus aria-hidden className="size-3.5 text-fg-muted" />
        )}
        <span className="tabular-nums">{row.image_urls.length} ảnh</span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 space-y-3 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-caption font-semibold text-navy-900">Ảnh SKU {row.sku}</p>
          <label className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-brand-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-brand-700">
            {uploading ? (
              <LoaderCircle aria-hidden className="size-3 animate-spin" />
            ) : (
              <Upload aria-hidden className="size-3" />
            )}
            <span>{uploading ? "Đang tải…" : "Tải lên"}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={uploading}
              className="sr-only"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                onUpload(files);
              }}
            />
          </label>
        </div>

        {row.image_urls.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {row.image_urls.map((url, idx) => (
              <div
                key={url}
                className="relative size-14 overflow-hidden rounded-md border border-border bg-bg-subtle"
              >
                <Image src={url} alt="" fill unoptimized className="object-cover" />
                {idx === 0 ? (
                  <span className="absolute bottom-0.5 left-0.5 rounded bg-navy-900/85 px-1 text-[9px] font-semibold text-white">
                    Chính
                  </span>
                ) : null}
                {row.image_urls.length > 1 ? (
                  <div className="absolute top-0.5 left-0.5 flex rounded bg-bg/90">
                    {[-1, 1].map((delta) => {
                      const next = idx + delta;
                      if (next < 0 || next >= row.image_urls.length) return null;
                      const Arrow = delta < 0 ? ArrowLeft : ArrowRight;
                      return (
                        <button
                          key={delta}
                          type="button"
                          aria-label={`Chuyển ảnh SKU ${idx + 1} sang ${delta < 0 ? "trái" : "phải"}`}
                          onClick={() => {
                            const reordered = [...row.image_urls];
                            [reordered[idx], reordered[next]] = [reordered[next], reordered[idx]];
                            onChangeUrls(reordered);
                          }}
                          className="grid size-4 place-items-center rounded hover:bg-bg-subtle"
                        >
                          <Arrow aria-hidden className="size-2.5" />
                        </button>
                      );
                    })}
                  </div>
                ) : null}
                <button
                  type="button"
                  aria-label="Xóa ảnh SKU"
                  onClick={() => onChangeUrls(row.image_urls.filter((u) => u !== url))}
                  className="absolute top-0.5 right-0.5 grid size-4 place-items-center rounded bg-bg/90 text-danger-600"
                >
                  <X aria-hidden className="size-3" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-caption text-fg-muted">SKU chưa có ảnh riêng (dùng ảnh chung).</p>
        )}

        {productGallery.length > 0 ? (
          <div className="space-y-1.5 border-t border-border pt-2">
            <p className="text-[11px] font-medium text-fg-muted">Chọn nhanh từ ảnh chung:</p>
            <div className="flex flex-wrap gap-1.5">
              {productGallery.map((url) => {
                const attached = row.image_urls.includes(url);
                return (
                  <button
                    key={url}
                    type="button"
                    disabled={!attached && row.image_urls.length >= MAX_VARIANT_IMAGES}
                    onClick={() =>
                      onChangeUrls(
                        attached
                          ? row.image_urls.filter((u) => u !== url)
                          : [...row.image_urls, url],
                      )
                    }
                    className={cn(
                      "relative size-10 overflow-hidden rounded border-2",
                      attached ? "border-brand-600" : "border-border opacity-75 hover:opacity-100",
                    )}
                  >
                    <Image src={url} alt="" fill unoptimized className="object-cover" />
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
