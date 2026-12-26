import Link from "next/link";
import { ArrowRight, MapPinOff } from "lucide-react";

export function StorefrontNotFound() {
  return (
    <main className="grid flex-1 place-items-center bg-white px-4 py-16 [font-family:var(--font-geist-sans,Arial),sans-serif] text-zinc-950 md:py-24">
      <div className="w-full max-w-2xl rounded-3xl border border-emerald-100 bg-emerald-50 px-5 py-14 text-center sm:px-10">
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-white text-emerald-800">
          <MapPinOff aria-hidden="true" className="size-6" />
        </div>
        <p className="mt-6 text-sm font-semibold text-emerald-800">Lỗi 404</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight">Không tìm thấy trang</h1>
        <p className="mx-auto mt-4 max-w-sm leading-7 text-zinc-600">
          Trang này có thể đã chuyển sang địa chỉ khác. Bạn có thể về trang chủ hoặc xem danh mục xe đạp.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Về trang chủ
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
          <Link
            href="/products?type=bike"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-emerald-200 bg-white px-4 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
          >
            Xem xe đạp
          </Link>
        </div>
      </div>
    </main>
  );
}
