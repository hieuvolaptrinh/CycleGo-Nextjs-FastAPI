import { Suspense } from "react";
import { AdminInventory } from "@/components/section/admin/inventory/admin-inventory";

export const metadata = { title: "Kho & biến thể · Quản trị" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <p role="status" className="py-6 text-body-sm text-fg-muted">
          Đang tải quản lý kho…
        </p>
      }
    >
      <AdminInventory />
    </Suspense>
  );
}
