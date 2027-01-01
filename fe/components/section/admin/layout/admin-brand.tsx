import { CycleGoLogo } from "@/components/cyclego-logo";

export function AdminBrand({ compact = false }: { compact?: boolean }) {
  return <CycleGoLogo compact={compact} className={compact ? "h-auto w-8" : "h-auto w-28"} />;
}
