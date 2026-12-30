import { StoreSkeleton as Skeleton } from "@/components/storefront/skeleton";

export function ProductDetailSkeleton() {
  return (
    <main className="bg-neutral-50">
      <p role="status" className="sr-only">Đang tải thông tin sản phẩm…</p>
      <div className="mx-auto max-w-6xl px-4 pt-5 pb-16 sm:px-6 lg:px-8">
        <Skeleton className="mb-4 h-4 w-64" />
        <div className="grid items-start gap-4 lg:grid-cols-[53fr_47fr]">
          <div className="grid gap-4">
            <div className="rounded-[12px] bg-white p-5">
              <Skeleton className="mx-auto aspect-[3/2] w-full max-w-[460px]" />
              <div className="mx-auto mt-8 grid max-w-[460px] grid-cols-4 gap-2">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="aspect-[3/2]" />)}</div>
            </div>
            <Skeleton className="h-18 rounded-[12px]" />
          </div>
          <div className="space-y-5 rounded-[12px] bg-white p-5">
            <Skeleton className="h-5 w-32" /><Skeleton className="h-7 w-3/4" /><Skeleton className="h-6 w-32" />
            <Skeleton className="h-10 w-32" /><Skeleton className="h-11 w-full" /><Skeleton className="h-12 w-full" />
          </div>
        </div>
      </div>
    </main>
  );
}
