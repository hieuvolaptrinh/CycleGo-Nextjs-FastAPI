"use client";

import { Search } from "lucide-react";
import { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { catalogSearchHref } from "@/lib/storefront/catalog-search";

const inputClass = "h-11 min-w-0 flex-1 rounded-l-full pl-4 text-sm outline-none placeholder:text-zinc-500";

function SearchInput({ query = "" }: { query?: string }) {
  return (
    <input key={query} type="search" name="q" maxLength={100} defaultValue={query}
      aria-label="Từ khóa tìm sản phẩm" placeholder="Tìm xe đạp, phụ kiện…" className={inputClass} />
  );
}

function CurrentSearchInput() {
  const pathname = usePathname();
  const params = useSearchParams();
  return <SearchInput query={pathname === "/products" ? params.get("q")?.trim() : ""} />;
}

export function StorefrontSearch() {
  const router = useRouter();
  return (
    <form action="/products" role="search" aria-label="Tìm kiếm toàn cửa hàng"
      className="col-span-2 row-start-2 mb-2 flex min-w-0 items-center rounded-full border border-zinc-200 bg-slate-50 focus-within:border-navy-900 focus-within:ring-2 focus-within:ring-navy-900/20 md:col-span-1 md:col-start-2 md:row-start-1 md:mb-0"
      onSubmit={(event) => {
        event.preventDefault();
        router.push(catalogSearchHref(new FormData(event.currentTarget)));
      }}>
      <Suspense fallback={<SearchInput />}>
        <CurrentSearchInput />
      </Suspense>
      <button type="submit" aria-label="Tìm kiếm"
        className="grid size-11 shrink-0 place-items-center rounded-full text-navy-900 hover:bg-navy-100 focus-visible:outline-2">
        <Search aria-hidden="true" className="size-5" />
      </button>
    </form>
  );
}
