import type { ReactNode } from "react";
import Link from "next/link";

import { cn } from "cn";
import { storeButtonVariants } from "@/components/storefront/button";

/**
 * Empty state — design-system.md mục 2.10 (HN02 · #137).
 * Tiêu đề + một câu giải thích + nút secondary quay lại danh mục.
 * Dùng trong luồng nội dung, không tự biến mất.
 */
export function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
  icon,
  className,
  children,
}: {
  title: string;
  description?: string;
  /** Nhãn nút secondary, VD "Xóa bộ lọc", "Tiếp tục mua sắm". */
  actionLabel?: string;
  /** Đích của nút hành động, VD "/products". */
  actionHref?: string;
  icon?: ReactNode;
  className?: string;
  /** Nội dung bổ sung (VD: nút "Thử lại" khi lỗi tải dữ liệu). */
  children?: ReactNode;
}) {
  return (
    <div
      data-slot="store-empty-state"
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border border-border bg-bg-subtle px-6 py-12 text-center",
        className,
      )}
    >
      {icon ? <div className="text-fg-muted">{icon}</div> : null}
      <p className="text-h3 text-fg">{title}</p>
      {description ? <p className="max-w-md text-body-sm text-fg-muted">{description}</p> : null}
      {actionLabel && actionHref ? (
        <Link
          href={actionHref}
          className={cn(storeButtonVariants({ variant: "secondary", size: "md" }))}
        >
          {actionLabel}
        </Link>
      ) : null}
      {children}
    </div>
  );
}
