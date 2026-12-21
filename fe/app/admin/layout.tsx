import { Suspense } from "react";
import { AdminShell } from "@/components/section/admin/layout/admin-shell";

export default function Layout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<p role="status" className="p-6 text-body-sm text-fg-muted">Đang tải trang quản trị…</p>}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
