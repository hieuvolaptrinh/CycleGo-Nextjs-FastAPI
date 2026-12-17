import { Suspense } from "react";
import { AdminShell } from "@/components/section/admin/layout/admin-shell";

export default function Layout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<p role="status" className="p-6 text-sm text-zinc-600">Loading store management…</p>}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
