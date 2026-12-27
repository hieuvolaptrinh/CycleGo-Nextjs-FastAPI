import { StoreSkeleton } from "@/components/storefront/skeleton";

export default function StorefrontLoading() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <p role="status" className="font-medium text-navy-900">Đang tải nội dung…</p>
      <StoreSkeleton className="mt-4 h-9 w-64 max-w-full" />
      <StoreSkeleton className="mt-3 h-5 w-96 max-w-full" />
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((id) => (
          <StoreSkeleton key={id} className="h-52 rounded-2xl" />
        ))}
      </div>
    </main>
  );
}
