import type { ButtonHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";

import { cn } from "cn";

/**
 * Button dùng chung cửa hàng — design-system.md mục 2.1 và 6 (HN02 · #137).
 * Trạng thái: nghỉ / hover / focus (outline 2px brand-600, offset 2) /
 * đang xử lý (spinner, chặn bấm lần hai) / vô hiệu (opacity 50%, giữ trong DOM).
 * Cao 36px (sm) · 44px (md, vùng chạm tối thiểu) · 52px (lg, CTA checkout mobile).
 */
const storeButtonVariants = cva(
  "inline-flex shrink-0 select-none items-center justify-center gap-2 rounded-md whitespace-nowrap font-semibold transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:cursor-not-allowed aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary: "bg-brand-600 text-white hover:bg-brand-700",
        secondary: "border-transparent bg-navy-50 text-navy-700 hover:bg-navy-100",
        ghost: "bg-transparent text-fg-muted hover:bg-bg-subtle hover:text-fg",
        danger: "border border-danger-600 bg-transparent text-danger-600 hover:bg-danger-50",
      },
      size: {
        sm: "h-9 px-3 text-body-sm",
        md: "h-11 px-4 text-body",
        lg: "h-13 px-6 text-body",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export type StoreButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof storeButtonVariants> & {
    /** Đang xử lý: spinner + chặn bấm lặp (design-system mục 2.1). */
    loading?: boolean;
    /** Vô hiệu nhưng vẫn giữ trong DOM để đọc được `title` lý do (mục 2.1, 2.4). */
    ariaDisabled?: boolean;
  };

export function StoreButton({
  className,
  variant,
  size,
  loading = false,
  ariaDisabled = false,
  disabled,
  type = "button",
  children,
  ...props
}: StoreButtonProps) {
  return (
    <button
      data-slot="store-button"
      type={type}
      className={cn(storeButtonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-disabled={ariaDisabled || undefined}
      {...props}
    >
      {loading ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
      {children}
    </button>
  );
}

export { storeButtonVariants };
