import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function AdminHeading({
  title,
  description,
  eyebrow,
  action,
}: {
  title: string;
  description: string;
  eyebrow?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-0.5 text-[12px] font-normal text-fg-muted/85">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-heading text-[22px] leading-7 font-semibold tracking-[-0.02em] text-navy-900">
          {title}
        </h1>
        <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-fg-muted">
          {description}
        </p>
      </div>
      {action ? <div className="flex flex-wrap items-center gap-2">{action}</div> : null}
    </div>
  );
}

export function AdminEmpty({ children }: { children: ReactNode }) {
  return <p className="px-5 py-12 text-center text-body-sm text-fg-muted">{children}</p>;
}

export function AdminKpiCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "navy",
  className,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone?: "brand" | "navy" | "success" | "warning" | "danger";
  className?: string;
}) {
  const toneClass: Record<NonNullable<typeof tone>, string> = {
    brand: "text-brand-600 dark:text-brand-400",
    navy: "text-navy-400",
    success: "text-success-600",
    warning: "text-warning-600",
    danger: "text-danger-600",
  };
  return (
    <div
      className={cn(
        "min-w-0 rounded-[10px] border border-border/75 bg-bg px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:px-5 sm:py-4",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[12.5px] font-normal text-fg-muted">{label}</p>
        {Icon ? <Icon aria-hidden className={cn("size-4 shrink-0", toneClass[tone])} /> : null}
      </div>
      <p className="mt-2 overflow-x-auto whitespace-nowrap text-[22px] leading-7 font-semibold tracking-[-0.02em] text-navy-900 tabular-nums">
        {value}
      </p>
      {hint ? <p className="mt-1 text-[12px] font-normal text-fg-muted">{hint}</p> : null}
    </div>
  );
}
