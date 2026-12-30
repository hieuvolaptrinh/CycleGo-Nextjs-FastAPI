import test from "node:test";
import assert from "node:assert/strict";
import {
  buildVariantAxes,
  extractVariantOptions,
  formatVariantOptionsLabel,
  isAxisValueInStockForSelection,
  resolveColorHex,
  selectVariantForAxisValue,
} from "./variant-options.ts";

const sampleVariants = [
  {
    id: 1,
    color: "Đỏ",
    size: "M",
    color_hex: "#DC2626",
    options: { "Màu sắc": "Đỏ", Size: "M", Pin: "36V 10Ah" },
    available_quantity: 5,
  },
  {
    id: 2,
    color: "Đỏ",
    size: "L",
    color_hex: "#DC2626",
    options: { "Màu sắc": "Đỏ", Size: "L", Pin: "48V 15Ah" },
    available_quantity: 0,
  },
  {
    id: 3,
    color: "Xanh dương",
    size: "M",
    color_hex: "#2563EB",
    options: { "Màu sắc": "Xanh dương", Size: "M", Pin: "48V 15Ah" },
    available_quantity: 3,
  },
];

test("extractVariantOptions reads dynamic options and falls back to legacy size/color", () => {
  assert.deepEqual(extractVariantOptions({ color: "Đen", size: "L" }), {
    "Màu sắc": "Đen",
    Size: "L",
  });
  assert.deepEqual(
    extractVariantOptions({
      options: { "Màu sắc": "Đỏ", Size: "M", Pin: "48V" },
      color: "Ignored",
      size: "Ignored",
    }),
    { "Màu sắc": "Đỏ", Size: "M", Pin: "48V" },
  );
  assert.deepEqual(
    extractVariantOptions({
      options_at_purchase: { "Màu sắc": "Trắng", "Phiên bản": "Pro" },
    }),
    { "Màu sắc": "Trắng", "Phiên bản": "Pro" },
  );
});

test("buildVariantAxes orders Màu sắc, Size, then custom axes with hex swatches", () => {
  const axes = buildVariantAxes(sampleVariants);
  assert.deepEqual(
    axes.map((a) => a.name),
    ["Màu sắc", "Size", "Pin"],
  );
  assert.equal(axes[0].isColor, true);
  assert.equal(axes[0].values[0].colorHex, "#DC2626");
  assert.equal(axes[1].isSize, true);
  assert.deepEqual(
    axes[2].values.map((v) => v.value),
    ["36V 10Ah", "48V 15Ah"],
  );
});

test("selectVariantForAxisValue prefers maximum overlap and in-stock options", () => {
  const nextPin = selectVariantForAxisValue(sampleVariants, sampleVariants[0], "Pin", "48V 15Ah");
  assert.equal(nextPin.id, 3); // matches Size M + in-stock

  const nextColor = selectVariantForAxisValue(sampleVariants, sampleVariants[0], "Màu sắc", "Xanh dương");
  assert.equal(nextColor.id, 3);
});

test("isAxisValueInStockForSelection checks stock compatibility", () => {
  assert.equal(isAxisValueInStockForSelection(sampleVariants, sampleVariants[0], "Size", "L"), false);
  assert.equal(isAxisValueInStockForSelection(sampleVariants, sampleVariants[0], "Pin", "48V 15Ah"), true);
});

test("resolveColorHex honors explicit valid hex and falls back to Vietnamese names", () => {
  assert.equal(resolveColorHex("Tùy chỉnh", "#abc"), "#AABBCC");
  assert.equal(resolveColorHex("Cam", null), "#F97316");
  assert.equal(resolveColorHex("Không xác định", "invalid"), "#64748B");
});

test("formatVariantOptionsLabel formats arbitrary axes in Vietnamese", () => {
  assert.equal(
    formatVariantOptionsLabel(sampleVariants[0]),
    "Đỏ · Cỡ M · Pin: 36V 10Ah",
  );
  assert.equal(formatVariantOptionsLabel({}), "Mặc định");
});
