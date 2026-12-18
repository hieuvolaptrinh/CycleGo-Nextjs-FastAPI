"use client";

import { Minus, Plus } from "lucide-react";

import { cn } from "cn";

/**
 * QuantityStepper — design-system.md mục 2.5 (HN02 · #137).
 * Ô giữa rộng 48px, tabular-nums, đọc được bằng bàn phím.
 * Cận dưới 1, cận trên available_quantity; chạm trần: nút + vô hiệu
 * + chú thích "Chỉ còn N chiếc". Không tối ưu lạc quan ở v1 — mỗi lần đổi
 * gọi API và hiển thị trạng thái đang lưu do trang chứa quyết định.
 */
export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max,
  disabled,
  className,
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  /** available_quantity của SKU (mục 2.5). Bỏ qua nếu không giới hạn. */
  max?: number;
  disabled?: boolean;
  className?: string;
}) {
  const atMin = value <= min;
  const atMax = max !== undefined && value >= max;

  return (
    <div data-slot="store-quantity-stepper" className={cn("flex flex-col gap-1", className)}>
      <div
        className={cn(
          "inline-flex h-11 items-center rounded-md border border-border bg-bg",
          disabled && "opacity-50",
        )}
      >
        <button
          type="button"
          aria-label="Giảm số lượng"
          className="grid size-11 place-items-center rounded-l-md text-fg hover:bg-bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 disabled:pointer-events-none disabled:opacity-50"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={disabled || atMin}
        >
          <Minus aria-hidden="true" className="size-4" />
        </button>
        <output
          aria-live="polite"
          className="w-12 text-center text-body tabular-nums text-fg"
        >
          {value}
        </output>
        <button
          type="button"
          aria-label="Tăng số lượng"
          className="grid size-11 place-items-center rounded-r-md text-fg hover:bg-bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 disabled:pointer-events-none disabled:opacity-50"
          onClick={() => onChange(Math.min(max ?? value + 1, value + 1))}
          disabled={disabled || atMax}
        >
          <Plus aria-hidden="true" className="size-4" />
        </button>
      </div>
      {atMax && max !== undefined ? (
        <p className="text-caption text-warning-600">Chỉ còn {max} chiếc</p>
      ) : null}
    </div>
  );
}
