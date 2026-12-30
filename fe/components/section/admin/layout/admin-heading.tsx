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
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-1 text-caption font-semibold tracking-wider text-brand-600 uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-heading text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-body-sm leading-relaxed text-fg-muted">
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
    brand: "bg-brand-50 text-brand-700 dark:text-brand-400",
    navy: "bg-navy-50 text-navy-700",
    success: "bg-success-50 text-success-600",
    warning: "bg-warning-50 text-warning-600",
    danger: "bg-danger-50 text-danger-600",
  };
  return (
    <div
      className={cn(
        "min-w-0 rounded-xl border border-border bg-bg p-4 shadow-2xs transition-colors",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-caption font-medium text-fg-muted">{label}</p>
        {Icon ? (
          <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", toneClass[tone])}>
            <Icon aria-hidden className="size-4" />
          </span>
        ) : null}
      </div>
      <p className="mt-2 truncate text-2xl font-bold tracking-tight text-navy-900 tabular-nums">
        {value}
      </p>
      {hint ? <p className="mt-1 truncate text-caption text-fg-muted">{hint}</p> : null}
    </div>
  );
}
