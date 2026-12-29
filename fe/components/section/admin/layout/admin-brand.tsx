import { Bike } from "lucide-react";

export function AdminBrand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 font-heading text-h2 font-bold tracking-tight text-neutral-0">
      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-brand-600 text-navy-900">
        <Bike aria-hidden className="size-6" strokeWidth={2.25} />
      </span>
      {!compact && "CycleGo"}
    </span>
  );
}
