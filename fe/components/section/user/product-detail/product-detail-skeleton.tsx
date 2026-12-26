import { Skeleton } from "@/components/ui/skeleton";

export function ProductDetailSkeleton() {
  return (
    <div className="min-h-screen bg-[#F6FBF8]">
      <div className="border-b border-[#D8EAE0] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <p role="status" className="font-medium text-fg">Đang tải thông tin sản phẩm…</p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <Skeleton className="aspect-[4/3] w-full rounded-2xl bg-white" />
            <div className="flex gap-2.5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <Skeleton
                  key={idx}
                  className="aspect-[4/3] w-20 rounded-xl bg-white"
                />
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="space-y-4 rounded-2xl border border-[#D8EAE0] bg-white p-6">
              <Skeleton className="h-4 w-32 bg-[#E6F2EC]" />
              <Skeleton className="h-8 w-3/4 bg-[#E6F2EC]" />
              <Skeleton className="h-16 w-full rounded-xl bg-[#F6FBF8]" />
              <Skeleton className="h-16 w-full bg-[#E6F2EC]" />
              <div className="flex gap-2 pt-2">
                <Skeleton className="h-10 w-20 rounded-xl bg-[#E6F2EC]" />
                <Skeleton className="h-10 w-20 rounded-xl bg-[#E6F2EC]" />
                <Skeleton className="h-10 w-20 rounded-xl bg-[#E6F2EC]" />
              </div>
              <Skeleton className="h-11 w-full rounded-xl bg-[#E6F2EC]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
