import type { HTMLAttributes } from "react";
import { cn } from "cn";

/**
 * Skeleton — design-system.md mục 2.10 (HN02 · #137).
 * Nền neutral-100, không hiệu ứng nhấp nháy mạnh; truyền kích thước khối thật
 * qua className (VD: "h-4 w-32", "aspect-[4/3] w-full").
 */
export function StoreSkeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="store-skeleton"
      aria-hidden="true"
      className={cn("animate-pulse rounded-md bg-neutral-100", className)}
      {...props}
    />
  );
}
