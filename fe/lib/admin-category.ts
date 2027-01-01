export type AdminCategoryAttributes = Record<string, string[]>;

export type AdminCategory = {
  id: number;
  name: string;
  slug: string;
  attributes?: AdminCategoryAttributes;
  product_count: number;
};

export type AdminCategoryPage = {
  items: AdminCategory[];
  page: number;
  page_size: number;
  total: number;
};

export type AdminCategoryCreatePayload = {
  name: string;
  slug: string;
  attributes?: AdminCategoryAttributes;
};

export type AdminCategoryUpdatePayload = {
  name?: string;
  slug?: string;
  attributes?: AdminCategoryAttributes;
};

export type AdminCategoryDeleteResponse = {
  id: number;
  deleted: boolean;
};

export type CategoryDraft = {
  name: string;
  slug: string;
  attributes?: AdminCategoryAttributes;
};

export type CategoryFieldErrors = Partial<Record<"name" | "slug", string>>;

export type CategoryDeleteState = {
  canDelete: boolean;
  reason: string | null;
};

export const CATEGORY_MAX_LENGTH = 255;
export const CATEGORY_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function categoryListPath(query: string, page = 1, pageSize = 12): string {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  const trimmed = query.trim();
  if (trimmed) {
    params.set("q", trimmed);
  }
  return `categories?${params.toString()}`;
}

const numberFormatter = new Intl.NumberFormat("vi-VN");

export function formatProductCount(count: number): string {
  return numberFormatter.format(Math.max(0, Math.trunc(count)));
}

/**
 * Chuyển tên danh mục tiếng Việt sang slug gợi ý hợp lệ với pattern backend
 * `^[a-z0-9]+(?:-[a-z0-9]+)*$`.
 */
export function slugifyCategoryName(input: string): string {
  const ascii = input
    .trim()
    .replace(/[đĐ]/g, "d")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (ascii.length <= CATEGORY_MAX_LENGTH) {
    return ascii;
  }
  return ascii.slice(0, CATEGORY_MAX_LENGTH).replace(/-+$/g, "");
}

export function validateCategoryDraft(values: CategoryDraft): CategoryFieldErrors {
  const errors: CategoryFieldErrors = {};
  const name = values.name.trim();
  const slug = values.slug.trim();

  if (!name) {
    errors.name = "Vui lòng nhập tên danh mục.";
  } else if (Array.from(name).length > CATEGORY_MAX_LENGTH) {
    errors.name = `Tên danh mục tối đa ${CATEGORY_MAX_LENGTH} ký tự.`;
  }

  if (!slug) {
    errors.slug = "Vui lòng nhập đường dẫn (slug).";
  } else if (slug.length > CATEGORY_MAX_LENGTH) {
    errors.slug = `Slug tối đa ${CATEGORY_MAX_LENGTH} ký tự.`;
  } else if (!CATEGORY_SLUG_PATTERN.test(slug)) {
    errors.slug = "Slug chỉ gồm chữ thường a-z, số 0-9 và dấu gạch ngang đơn (ví dụ: xe-dia-hinh).";
  }

  return errors;
}

export function normalizeCategoryAttributes(
  raw: AdminCategoryAttributes | undefined,
): AdminCategoryAttributes {
  const result: AdminCategoryAttributes = {};
  if (!raw || typeof raw !== "object") return result;
  for (const [rawKey, rawValues] of Object.entries(raw)) {
    const key = rawKey.trim();
    if (!key) continue;
    const seen = new Set<string>();
    const values: string[] = [];
    for (const item of Array.isArray(rawValues) ? rawValues : []) {
      const val = String(item).trim();
      const lower = val.toLowerCase();
      if (val && !seen.has(lower)) {
        seen.add(lower);
        values.push(val);
      }
    }
    result[key] = values;
  }
  return result;
}

function attributesEqual(
  a: AdminCategoryAttributes | undefined,
  b: AdminCategoryAttributes | undefined,
): boolean {
  const na = normalizeCategoryAttributes(a);
  const nb = normalizeCategoryAttributes(b);
  const keysA = Object.keys(na).sort();
  const keysB = Object.keys(nb).sort();
  if (keysA.length !== keysB.length) return false;
  return keysA.every((key, idx) => {
    if (key !== keysB[idx]) return false;
    const va = na[key];
    const vb = nb[key];
    return va.length === vb.length && va.every((v, i) => v === vb[i]);
  });
}

export function buildCategoryCreatePayload(values: CategoryDraft): AdminCategoryCreatePayload {
  const payload: AdminCategoryCreatePayload = {
    name: values.name.trim(),
    slug: values.slug.trim(),
  };
  if (values.attributes !== undefined) {
    const normalized = normalizeCategoryAttributes(values.attributes);
    if (Object.keys(normalized).length > 0) {
      payload.attributes = normalized;
    }
  }
  return payload;
}

/**
 * Chỉ gửi các trường thực sự thay đổi cho PATCH `/api/v1/admin/categories/{id}`.
 * Trả về `null` nếu dữ liệu sau khi trim không đổi để tránh gọi PATCH rỗng (422).
 */
export function buildCategoryUpdatePayload(
  original: Pick<AdminCategory, "name" | "slug" | "attributes">,
  values: CategoryDraft,
): AdminCategoryUpdatePayload | null {
  const name = values.name.trim();
  const slug = values.slug.trim();
  const payload: AdminCategoryUpdatePayload = {};

  if (name !== original.name) {
    payload.name = name;
  }
  if (slug !== original.slug) {
    payload.slug = slug;
  }
  if (
    values.attributes !== undefined &&
    !attributesEqual(original.attributes, values.attributes)
  ) {
    payload.attributes = normalizeCategoryAttributes(values.attributes);
  }

  return Object.keys(payload).length > 0 ? payload : null;
}

/**
 * Quy tắc xóa danh mục (PRD §10 quy tắc 10, design-system §7, ticket #238):
 * danh mục còn sản phẩm (product_count > 0) không được xóa và hiện lý do ngay tại chỗ.
 */
export function getCategoryDeleteState(
  category: Pick<AdminCategory, "product_count">,
): CategoryDeleteState {
  if (category.product_count > 0) {
    return {
      canDelete: false,
      reason: `Còn ${formatProductCount(category.product_count)} sản phẩm`,
    };
  }
  return {
    canDelete: true,
    reason: null,
  };
}

function normalizeSearchKey(text: string): string {
  return text
    .trim()
    .replace(/[đĐ]/g, "d")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ");
}

export function filterAdminCategories(items: AdminCategory[], query: string): AdminCategory[] {
  const trimmed = query.trim();
  if (!trimmed) return items;
  const lowered = trimmed.toLowerCase();
  const folded = normalizeSearchKey(trimmed);

  return items.filter((item) => {
    if (item.name.toLowerCase().includes(lowered) || item.slug.toLowerCase().includes(lowered)) {
      return true;
    }
    if (!folded) return false;
    return (
      normalizeSearchKey(item.name).includes(folded) ||
      normalizeSearchKey(item.slug).includes(folded)
    );
  });
}

type ApiLikeError = {
  status?: number;
  message?: string;
  errors?: Array<{ field: string | null; message: string }> | null;
};

/**
 * Trích xuất thông báo lỗi từ API (409/422/...) để hiển thị nguyên văn
 * theo yêu cầu AC-3 ticket #238, kèm lỗi theo từng trường nếu có.
 */
export function extractCategoryApiError(error: unknown): {
  message: string;
  fieldErrors: CategoryFieldErrors;
} {
  const fallback = "Không thể lưu danh mục. Vui lòng thử lại.";
  if (typeof error !== "object" || error === null) {
    return { message: fallback, fieldErrors: {} };
  }

  const apiError = error as ApiLikeError;
  const fieldErrors: CategoryFieldErrors = {};

  if (Array.isArray(apiError.errors)) {
    for (const entry of apiError.errors) {
      if ((entry.field === "name" || entry.field === "slug") && entry.message && !fieldErrors[entry.field]) {
        fieldErrors[entry.field] = entry.message;
      }
    }
  }

  const KNOWN_CATEGORY_ERRORS: Record<string, string> = {
    category_name_or_slug_exists: "Tên hoặc đường dẫn (slug) danh mục đã tồn tại.",
    category_has_products: "Danh mục còn sản phẩm, không thể xóa.",
    category_not_found: "Không tìm thấy danh mục.",
  };

  const rawMessage =
    typeof apiError.message === "string" && apiError.message.trim()
      ? apiError.message.trim()
      : fallback;
  const message = KNOWN_CATEGORY_ERRORS[rawMessage] ?? rawMessage;

  return { message, fieldErrors };
}
