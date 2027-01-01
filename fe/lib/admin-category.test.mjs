import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCategoryCreatePayload,
  buildCategoryUpdatePayload,
  categoryListPath,
  extractCategoryApiError,
  filterAdminCategories,
  getCategoryDeleteState,
  slugifyCategoryName,
  validateCategoryDraft,
} from "./admin-category.ts";

test("categoryListPath builds server search query params cleanly", () => {
  assert.equal(categoryListPath("", 1, 12), "categories?page=1&page_size=12");
  assert.equal(categoryListPath("   ", 2, 12), "categories?page=2&page_size=12");
  const params = new URLSearchParams(categoryListPath("  Xe & phụ kiện ", 2, 12).split("?")[1]);
  assert.deepEqual(Object.fromEntries(params), {
    page: "2",
    page_size: "12",
    q: "Xe & phụ kiện",
  });
});

test("slugifyCategoryName normalizes Vietnamese names into valid ASCII slugs", () => {
  assert.equal(slugifyCategoryName("  Xe địa hình  "), "xe-dia-hinh");
  assert.equal(slugifyCategoryName("Đèn & Phụ kiện!!"), "den-phu-kien");
  assert.equal(slugifyCategoryName("MTB 29 inch"), "mtb-29-inch");
  assert.equal(slugifyCategoryName("   ---   "), "");
});

test("validateCategoryDraft accepts valid name and slug and rejects invalid inputs", () => {
  assert.deepEqual(
    validateCategoryDraft({ name: "  Xe đua đường trường ", slug: "xe-dua-duong-truong" }),
    {},
  );

  const emptyErrors = validateCategoryDraft({ name: "   ", slug: "  " });
  assert.ok(emptyErrors.name);
  assert.ok(emptyErrors.slug);

  for (const badSlug of ["Xe-Dia-Hinh", "xe--dia-hinh", "-xe", "xe-", "../xe", "xe_dia_hinh"]) {
    const errors = validateCategoryDraft({ name: "Xe", slug: badSlug });
    assert.equal(errors.name, undefined);
    assert.ok(errors.slug, `Expected error for invalid slug: ${badSlug}`);
  }

  const tooLong = validateCategoryDraft({
    name: "A".repeat(256),
    slug: "a".repeat(256),
  });
  assert.ok(tooLong.name);
  assert.ok(tooLong.slug);
});

test("buildCategoryCreatePayload and buildCategoryUpdatePayload trim values and diff changes", () => {
  assert.deepEqual(
    buildCategoryCreatePayload({ name: "  Mũ bảo hiểm ", slug: " mu-bao-hiem " }),
    { name: "Mũ bảo hiểm", slug: "mu-bao-hiem" },
  );

  const original = { name: "Xe địa hình", slug: "demo-mtb" };
  assert.equal(
    buildCategoryUpdatePayload(original, { name: "  Xe địa hình  ", slug: "demo-mtb" }),
    null,
  );
  assert.deepEqual(
    buildCategoryUpdatePayload(original, { name: "Xe địa hình mới", slug: "demo-mtb" }),
    { name: "Xe địa hình mới" },
  );
  assert.deepEqual(
    buildCategoryUpdatePayload(original, { name: "Xe địa hình", slug: "xe-dia-hinh" }),
    { slug: "xe-dia-hinh" },
  );
  assert.deepEqual(
    buildCategoryCreatePayload({
      name: "Xe trợ lực",
      slug: "xe-tro-luc",
      attributes: { " Pin ": ["36V", "48V", "36V"], "Size": ["M", "L"] },
    }),
    {
      name: "Xe trợ lực",
      slug: "xe-tro-luc",
      attributes: { Pin: ["36V", "48V"], Size: ["M", "L"] },
    },
  );
  assert.deepEqual(
    buildCategoryUpdatePayload(
      { ...original, attributes: { Size: ["S", "M"] } },
      { name: "Xe địa hình", slug: "demo-mtb", attributes: { Size: ["S", "M", "L"] } },
    ),
    { attributes: { Size: ["S", "M", "L"] } },
  );
});

test("getCategoryDeleteState disables delete with inline reason when product_count > 0", () => {
  assert.deepEqual(getCategoryDeleteState({ product_count: 0 }), {
    canDelete: true,
    reason: null,
  });

  const nonEmpty = getCategoryDeleteState({ product_count: 3 });
  assert.equal(nonEmpty.canDelete, false);
  assert.equal(nonEmpty.reason, "Còn 3 sản phẩm");
});

test("filterAdminCategories matches Vietnamese names with or without diacritics and slugs", () => {
  const sample = [
    { id: 1, name: "Xe địa hình", slug: "demo-mtb", product_count: 2 },
    { id: 2, name: "Mũ bảo hiểm", slug: "demo-helmets", product_count: 0 },
  ];
  assert.equal(filterAdminCategories(sample, "").length, 2);
  assert.deepEqual(
    filterAdminCategories(sample, "dia hinh").map((c) => c.id),
    [1],
  );
  assert.deepEqual(
    filterAdminCategories(sample, "HELMETS").map((c) => c.id),
    [2],
  );
  assert.deepEqual(
    filterAdminCategories(sample, "demo mtb").map((c) => c.id),
    [1],
  );
});

test("extractCategoryApiError localizes known 409 error codes and maps 422 field errors", () => {
  const conflictDelete = extractCategoryApiError({
    status: 409,
    message: "Danh mục còn 2 sản phẩm.",
    errors: [{ field: "category_id", message: "category_has_products" }],
  });
  assert.equal(conflictDelete.message, "Danh mục còn 2 sản phẩm.");
  assert.deepEqual(conflictDelete.fieldErrors, {});

  const conflictDuplicate = extractCategoryApiError({
    status: 409,
    message: "category_name_or_slug_exists",
    errors: null,
  });
  assert.equal(conflictDuplicate.message, "Tên hoặc đường dẫn (slug) danh mục đã tồn tại.");

  const validationError = extractCategoryApiError({
    status: 422,
    message: "Invalid request data",
    errors: [{ field: "slug", message: "String should match pattern" }],
  });
  assert.equal(validationError.message, "Invalid request data");
  assert.equal(validationError.fieldErrors.slug, "String should match pattern");
});
