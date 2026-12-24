import { StoreSkeleton as Skeleton } from "@/components/storefront/skeleton";

export function CatalogSkeleton() {
  return (
    <div className="min-h-screen bg-[#F6FBF8]">
      <div className="border-b border-[#D8EAE0] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p role="status" className="font-medium text-fg">Đang tải sản phẩm…</p>
          <Skeleton className="mt-3 h-9 w-72 bg-[#E6F2EC]" />
          <Skeleton className="mt-2 h-5 w-96 max-w-full bg-[#E6F2EC]" />
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Skeleton className="h-10 w-full max-w-md rounded-xl bg-white" />
          <Skeleton className="h-10 w-44 rounded-xl bg-white" />
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div className="hidden space-y-4 rounded-2xl border border-[#D8EAE0] bg-white p-5 lg:block">
            <Skeleton className="h-5 w-24 bg-[#E6F2EC]" />
            <Skeleton className="h-9 w-full bg-[#E6F2EC]" />
            <Skeleton className="h-32 w-full bg-[#E6F2EC]" />
            <Skeleton className="h-24 w-full bg-[#E6F2EC]" />
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-[#D8EAE0] bg-white"
              >
                <Skeleton className="aspect-[4/3] w-full rounded-none bg-[#E6F2EC]" />
                <div className="space-y-2.5 p-5">
                  <Skeleton className="h-3 w-24 bg-[#E6F2EC]" />
                  <Skeleton className="h-5 w-3/4 bg-[#E6F2EC]" />
                  <Skeleton className="h-4 w-full bg-[#E6F2EC]" />
                  <div className="flex items-center justify-between pt-3">
                    <Skeleton className="h-6 w-20 bg-[#E6F2EC]" />
                    <Skeleton className="h-9 w-24 rounded-lg bg-[#E6F2EC]" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
