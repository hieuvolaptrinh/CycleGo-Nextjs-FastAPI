export type AdminBrand = {
  id: number;
  name: string;
  slug: string;
  logo_url: string | null;
  product_count: number;
};

export type AdminBrandCreatePayload = {
  name: string;
  slug: string;
};

export type AdminBrandUpdatePayload = {
  name?: string;
  slug?: string;
};

export type AdminBrandDeleteResponse = {
  id: number;
  deleted: boolean;
};

export type BrandDraft = {
  name: string;
  slug: string;
};

export type BrandFieldErrors = Partial<Record<"name" | "slug", string>>;

export type BrandDeleteState = {
  canDelete: boolean;
  reason: string | null;
};

export const BRAND_MAX_LENGTH = 255;
export const BRAND_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const numberFormatter = new Intl.NumberFormat("vi-VN");

export function formatBrandProductCount(count: number): string {
  return numberFormatter.format(Math.max(0, Math.trunc(count)));
}

export function brandListPath(query = ""): string {
  const trimmed = query.trim();
  if (!trimmed) return "brands";
  const params = new URLSearchParams({ q: trimmed });
  return `brands?${params.toString()}`;
}

export function slugifyBrandName(input: string): string {
  const ascii = input
    .trim()
    .replace(/[đĐ]/g, "d")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (ascii.length <= BRAND_MAX_LENGTH) {
    return ascii;
  }
  return ascii.slice(0, BRAND_MAX_LENGTH).replace(/-+$/g, "");
}

export function validateBrandDraft(values: BrandDraft): BrandFieldErrors {
  const errors: BrandFieldErrors = {};
  const name = values.name.trim();
  const slug = values.slug.trim();

  if (!name) {
    errors.name = "Vui lòng nhập tên thương hiệu.";
  } else if (Array.from(name).length > BRAND_MAX_LENGTH) {
    errors.name = `Tên thương hiệu tối đa ${BRAND_MAX_LENGTH} ký tự.`;
  }

  if (!slug) {
    errors.slug = "Vui lòng nhập đường dẫn (slug).";
  } else if (slug.length > BRAND_MAX_LENGTH) {
    errors.slug = `Slug tối đa ${BRAND_MAX_LENGTH} ký tự.`;
  } else if (!BRAND_SLUG_PATTERN.test(slug)) {
    errors.slug = "Slug chỉ gồm chữ thường a-z, số 0-9 và dấu gạch ngang đơn (ví dụ: giant-bikes).";
  }

  return errors;
}

export function buildBrandCreatePayload(values: BrandDraft): AdminBrandCreatePayload {
  return {
    name: values.name.trim(),
    slug: values.slug.trim(),
  };
}

export function buildBrandUpdatePayload(
  original: Pick<AdminBrand, "name" | "slug">,
  values: BrandDraft,
): AdminBrandUpdatePayload | null {
  const name = values.name.trim();
  const slug = values.slug.trim();
  const payload: AdminBrandUpdatePayload = {};

  if (name !== original.name) {
    payload.name = name;
  }
  if (slug !== original.slug) {
    payload.slug = slug;
  }

  return Object.keys(payload).length > 0 ? payload : null;
}

export function getBrandDeleteState(
  brand: Pick<AdminBrand, "product_count">,
): BrandDeleteState {
  if (brand.product_count > 0) {
    return {
      canDelete: false,
      reason: `Còn ${formatBrandProductCount(brand.product_count)} sản phẩm`,
    };
  }
  return {
    canDelete: true,
    reason: null,
  };
}

type ApiLikeError = {
  status?: number;
  message?: string;
  errors?: Array<{ field: string | null; message: string }> | null;
};

export function extractBrandApiError(error: unknown): {
  message: string;
  fieldErrors: BrandFieldErrors;
} {
  const fallback = "Không thể lưu thương hiệu. Vui lòng thử lại.";
  if (typeof error !== "object" || error === null) {
    return { message: fallback, fieldErrors: {} };
  }

  const apiError = error as ApiLikeError;
  const fieldErrors: BrandFieldErrors = {};

  if (Array.isArray(apiError.errors)) {
    for (const entry of apiError.errors) {
      if ((entry.field === "name" || entry.field === "slug") && entry.message && !fieldErrors[entry.field]) {
        fieldErrors[entry.field] = entry.message;
      }
    }
  }

  const message =
    typeof apiError.message === "string" && apiError.message.trim()
      ? apiError.message
      : fallback;

  return { message, fieldErrors };
}
