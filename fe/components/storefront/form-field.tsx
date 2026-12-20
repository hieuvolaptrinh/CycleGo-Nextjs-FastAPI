import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "cn";

/**
 * Form field — design-system.md mục 2.6 (HN02 · #137).
 * Nhãn phía trên (body-sm, fg-muted); bắt buộc có dấu * màu danger-600;
 * ô nhập cao 44px, radius-sm; lỗi: viền danger-600 + chữ lỗi 12px ngay dưới.
 * Placeholder không thay thế nhãn.
 */
export const storeInputClasses = cn(
  "h-11 w-full rounded-sm border border-border bg-bg px-3 text-body text-fg outline-none",
  "placeholder:text-fg-muted/70",
  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600",
  "aria-invalid:border-danger-600",
);

export function StoreField({
  label,
  htmlFor,
  required,
  error,
  errorId,
  hint,
  hintId,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  /** Thông báo lỗi nghiệp vụ — hiển thị nguyên văn từ API khi có mã lỗi. */
  error?: string;
  errorId?: string;
  hint?: string;
  hintId?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div data-slot="store-field" className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-body-sm text-fg-muted">
        {label}
        {required ? (
          <span aria-hidden="true" className="text-danger-600">
            {" "}
            *
          </span>
        ) : null}
      </label>
      {children ?? (
        <Input
          id={htmlFor}
          className={storeInputClasses}
          required={required}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
        />
      )}
      {hint && !error ? (
        <p id={hintId} className="text-caption text-fg-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-caption text-danger-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
