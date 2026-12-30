import { StoreSkeleton as Skeleton } from "@/components/storefront/skeleton";

export function CatalogSkeleton() {
  return (
    <main>
      <div className="min-h-[104px] bg-navy-900 sm:min-h-32 lg:min-h-[170px]" />
      <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-16 sm:px-6 lg:px-8 lg:pt-10">
      <p role="status" className="sr-only">Đang tải sản phẩm…</p>
      <div className="border-b border-navy-900 pb-6 lg:pb-8"><Skeleton className="h-8 w-40" /></div>
      <div className="mt-6 grid items-start gap-5 lg:mt-8 lg:grid-cols-[220px_minmax(0,1fr)]">
        <Skeleton className="h-11 w-full lg:h-96" />
        <ListingSkeleton />
      </div>
      </div>
    </main>
  );
}

export function ListingSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="overflow-hidden rounded-[8px] border border-neutral-200">
          <Skeleton className="aspect-square w-full rounded-none" />
          <div className="space-y-3 p-4"><Skeleton className="h-5 w-16" /><Skeleton className="h-5 w-3/4" /><Skeleton className="h-5 w-24" /></div>
        </div>
      ))}
    </div>
  );
}
