"use client";

import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { StoreButton, storeButtonVariants } from "@/components/storefront/button";

export default function StorefrontError({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:py-20">
      <div className="rounded-2xl border border-border bg-bg-subtle px-5 py-10 text-center">
        <TriangleAlert aria-hidden="true" className="mx-auto size-9 text-brand-700" />
        <div role="alert">
          <h1 className="mt-4 text-2xl font-bold text-navy-900">Đã xảy ra lỗi</h1>
          <p className="mt-2 text-fg-muted">Chưa thể hiển thị trang này. Bạn có thể thử lại hoặc về trang chủ.</p>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <StoreButton type="button" onClick={() => retry()}>Thử lại</StoreButton>
          <Link href="/" className={storeButtonVariants({ variant: "secondary" })}>Về trang chủ</Link>
        </div>
      </div>
    </main>
  );
}
