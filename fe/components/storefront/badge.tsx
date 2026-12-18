import type { ReactNode } from "react";
import { cn } from "cn";

/**
 * Badge trạng thái — design-system.md mục 2.3 (HN02 · #137).
 * Cao 24px, text-caption, radius-sm, padding ngang 8px. Không dùng badge cho hành động.
 */
export type StoreBadgeStatus =
  | "in-stock"
  | "low-stock"
  | "out-of-stock"
  | "discount"
  | "pending-payment"
  | "paid"
  | "cancelled"
  | "needs-review";

const badgeStyles: Record<StoreBadgeStatus, string> = {
  "in-stock": "bg-success-50 text-success-600",
  "low-stock": "bg-warning-50 text-warning-600",
  "out-of-stock": "bg-neutral-100 text-fg-muted",
  discount: "bg-accent-600 text-white",
  "pending-payment": "bg-warning-50 text-warning-600",
  paid: "bg-success-50 text-success-600",
  cancelled: "bg-neutral-100 text-fg-muted",
  "needs-review": "bg-danger-50 text-danger-600",
};

export function StoreBadge({
  status,
  children,
  className,
}: {
  status: StoreBadgeStatus;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      data-slot="store-badge"
      className={cn(
        "inline-flex h-6 items-center rounded-sm px-2 text-caption",
        badgeStyles[status],
        className,
      )}
    >
      {children}
    </span>
  );
}

/**
 * Badge tồn kho trên thẻ/danh sách — nói cụ thể theo số ("Còn 2 chiếc", mục 3).
 * Ngưỡng "sắp hết" là ≤ 2 (mục 2.3).
 */
export function StockBadge({
  inStock,
  remaining,
  className,
}: {
  inStock: boolean;
  remaining?: number;
  className?: string;
}) {
  if (!inStock) {
    return (
      <StoreBadge status="out-of-stock" className={className}>
        Hết hàng
      </StoreBadge>
    );
  }
  if (remaining !== undefined && remaining <= 2) {
    return (
      <StoreBadge status="low-stock" className={className}>
        Còn {remaining} chiếc
      </StoreBadge>
    );
  }
  return (
    <StoreBadge status="in-stock" className={className}>
      Còn hàng
    </StoreBadge>
  );
}
