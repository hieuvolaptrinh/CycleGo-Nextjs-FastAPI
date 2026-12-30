import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";

export const primaryAction =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-50";

export const secondaryAction =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-800 transition-colors hover:border-emerald-300 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

export const textAction =
  "inline-flex items-center gap-2 rounded-sm text-sm font-semibold text-emerald-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

export function Field({ label, ...input }: ComponentProps<typeof Input> & { label: string }) {
  return (
    <label className="grid min-w-0 gap-2 text-[0.9375rem] font-medium text-navy-900">
      <span>{label}</span>
      <Input
        className="h-12 rounded-xl border-zinc-200 bg-white px-3 text-zinc-900 focus-visible:border-emerald-700 focus-visible:ring-emerald-700/20"
        {...input}
      />
    </label>
  );
}

export function fieldValue(form: FormData, name: string) {
  return String(form.get(name) ?? "").trim();
}
