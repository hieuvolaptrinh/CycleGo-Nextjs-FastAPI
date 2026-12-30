import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Bike, Clock3, Package, ShoppingBag, Tags } from "lucide-react";
import { cn } from "cn";

import { storeButtonVariants } from "@/components/storefront/button";
import { EmptyState } from "@/components/storefront/empty-state";
import { Price } from "@/components/storefront/price";
import { StoreSkeleton } from "@/components/storefront/skeleton";
import { formatVnd } from "@/lib/format";
import { readPromotions, type DealItem } from "./promotions-data";

const deadline = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function PromotionsSection() {
  return (
    <main>
      <header className="relative isolate overflow-hidden bg-navy-900 text-white">
        <div className="absolute inset-y-0 right-0 -z-10 w-1/2 bg-brand-600 [clip-path:polygon(20%_0,100%_0,100%_100%,0_100%)]">
          <Image src="/images/cyclego/da-lat.webp" alt="" fill sizes="50vw" preload
            className="object-cover object-[60%_37%] [clip-path:polygon(calc(20%+8px)_0,100%_0,100%_100%,8px_100%)]" />
        </div>
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-9 lg:px-8 lg:py-12">
          <nav aria-label="Đường dẫn" className="flex flex-wrap gap-2 text-xs text-navy-100">
            <Link href="/" className="hover:underline">Trang chủ</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="text-white">Khuyến mãi</span>
          </nav>
          <h1 className="mt-2 text-[clamp(1.35rem,5.5vw,3.5rem)] leading-tight font-extrabold tracking-[-0.04em] uppercase">
            Khuyến mãi
          </h1>
          <p className="mt-2 w-1/2 text-sm text-navy-100 max-sm:hidden lg:text-base">
            Chọn sản phẩm để xem phiên bản được giảm giá.
          </p>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 pt-6 pb-16 sm:px-6 lg:px-8 lg:pt-10">
        <Suspense fallback={<DealsSkeleton />}>
          <Deals />
        </Suspense>
        <nav aria-label="Tiếp tục mua sắm" className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <Link href="/products" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-navy-900 hover:underline">
            Tất cả sản phẩm <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
          <Link href="/cart" className={storeButtonVariants({ variant: "secondary" })}>
            <ShoppingBag aria-hidden="true" /> Giỏ hàng
          </Link>
        </nav>
      </div>
    </main>
  );
}

const grid = "grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4";

function DealsSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Đang tải khuyến mãi…</span>
      <StoreSkeleton className="mb-5 h-9 w-72 max-w-full" />
      <div className={grid}>
        {[0, 1, 2, 3].map((key) => <StoreSkeleton key={key} className="aspect-[3/4]" />)}
      </div>
    </div>
  );
}

async function Deals() {
  const promotions = await readPromotions();
  if (!promotions) {
    return (
      <EmptyState title="Chưa tải được khuyến mãi" description="Kiểm tra kết nối rồi thử tải lại trang.">
        <a className={storeButtonVariants({ variant: "secondary" })} href="/promotions">Thử lại</a>
      </EmptyState>
    );
  }

  if (!promotions.length) {
    return (
      <EmptyState title="Hiện chưa có khuyến mãi" description="Bạn có thể xem các mẫu xe và phụ kiện trong danh mục."
        icon={<Tags aria-hidden="true" className="size-8" />}>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/products?type=bike" className={storeButtonVariants({ variant: "secondary" })}>Xe đạp</Link>
          <Link href="/products?type=part" className={storeButtonVariants({ variant: "secondary" })}>Phụ kiện</Link>
        </div>
      </EmptyState>
    );
  }

  return (
    <div className="space-y-10">
      {promotions.map(({ id, name, endsAt, items }) => (
        <section key={id} aria-labelledby={`deal-${id}`}>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-navy-900 pb-4">
            <h2 id={`deal-${id}`} className="text-xl font-bold tracking-tight text-navy-900 sm:text-2xl [overflow-wrap:anywhere]">
              {name}
            </h2>
            <p className="flex items-center gap-2 text-sm text-navy-700">
              <Clock3 aria-hidden="true" className="size-4" />
              <time dateTime={endsAt}>Kết thúc lúc {deadline.format(new Date(endsAt))}</time>
            </p>
          </div>
          <div className={cn(grid, items.length === 2 && "md:grid-cols-2 lg:grid-cols-2", items.length === 3 && "lg:grid-cols-3")}>
            {items.map((item) => (
              <DealCard key={item.variantId} item={item} count={items.length} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function DealCard({ item, count }: { item: DealItem; count: number }) {
  const single = count === 1;
  const Placeholder = item.type === "bike" ? Bike : Package;
  return (
    <Link
      href={`/products/${encodeURIComponent(item.slug)}?variant_id=${item.variantId}`}
      className={cn(
        "group flex flex-col overflow-hidden rounded-lg border border-border bg-white text-navy-900 transition-colors hover:border-navy-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
        single && "col-span-full sm:flex-row sm:items-center",
        count === 2 && "lg:flex-row lg:items-center",
      )}
    >
      <div className={cn("relative grid aspect-[4/3] place-items-center bg-bg-subtle", single && "sm:w-2/5 sm:max-w-sm", count === 2 && "lg:w-1/2")}>
        {item.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.image} alt="" loading="lazy" className={cn("absolute size-full object-contain", !item.inStock && "opacity-40")} />
        ) : <Placeholder aria-hidden="true" className="size-10 text-neutral-400" />}
        <span className="absolute top-2 left-2 max-w-[calc(100%-1rem)] rounded bg-brand-100 px-2 py-1 text-xs font-bold text-brand-900 sm:top-3 sm:left-3">
          {item.inStock ? `Giảm ${formatVnd(item.originalPrice - item.price)}` : "Hết hàng"}
        </span>
      </div>
      <div className={cn("flex flex-1 flex-col gap-2 p-3 sm:p-4", single && "sm:p-8")}>
        <p className="text-xs font-medium tracking-wide text-navy-600 uppercase">{item.type === "bike" ? "Xe đạp" : "Phụ kiện"}</p>
        <h3 className={cn("mb-auto text-base font-semibold sm:text-lg [overflow-wrap:anywhere]", single && "sm:text-2xl")}>{item.name}</h3>
        <Price amount={item.price} originalAmount={item.originalPrice} size={single ? "md" : "sm"} />
        <span className="mt-1 inline-flex items-center gap-2 text-sm font-semibold group-hover:underline">
          Xem chi tiết <ArrowRight aria-hidden="true" className="size-4" />
        </span>
      </div>
    </Link>
  );
}
