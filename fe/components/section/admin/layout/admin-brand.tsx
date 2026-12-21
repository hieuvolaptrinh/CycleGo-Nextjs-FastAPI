import { Bike } from "lucide-react";

export function AdminBrand() {
  return (
    <span className="inline-flex items-center gap-2.5 font-heading text-h2 font-bold tracking-tight text-neutral-0">
      <span className="grid size-10 place-items-center rounded-md bg-brand-600 text-navy-900">
        <Bike aria-hidden className="size-6" strokeWidth={2.25} />
      </span>
      CycleGo
    </span>
  );
}
