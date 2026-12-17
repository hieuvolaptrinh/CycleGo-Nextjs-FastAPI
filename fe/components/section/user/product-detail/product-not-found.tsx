import Link from "next/link";
import { ArrowLeft, Bike, Compass, Wrench } from "lucide-react";
import { products } from "@/lib/storefront/catalog";
import { ProductCard } from "@/components/section/user/catalog/product-card";
import type { StorefrontProduct } from "@/components/section/user/catalog/types";

interface ProductNotFoundProps {
  slug?: string;
}

export function ProductNotFound({ slug }: ProductNotFoundProps) {
  const allProducts = products as readonly StorefrontProduct[];
  const suggested = allProducts.filter((p) => p.featured).slice(0, 3);
  const fallbackSuggested =
    suggested.length > 0 ? suggested : allProducts.slice(0, 3);

  return (
    <div className="min-h-[75vh] bg-[#F6FBF8] px-4 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="rounded-3xl border border-[#D8EAE0] bg-white px-6 py-12 text-center shadow-2xs sm:px-12">
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#047857]">
            <Compass className="size-8" />
          </div>

          <p className="mt-5 text-xs font-bold uppercase tracking-widest text-[#047857]">
            404 · Trail Not Found
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            We couldn&apos;t find that product
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-slate-600">
            {slug ? (
              <>
                The item{" "}
                <span className="rounded bg-[#F6FBF8] px-1.5 py-0.5 font-mono text-xs text-slate-800 ring-1 ring-[#D8EAE0]">
                  {slug}
                </span>{" "}
                may have been retired, renamed, or moved to a newer model year.
              </>
            ) : (
              "The bike or component you're looking for may have been retired, renamed, or moved to a newer model year."
            )}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/products"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#047857] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#065F46]"
            >
              <ArrowLeft className="size-4" />
              Back to All Products
            </Link>
            <Link
              href="/products?type=bike"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#D8EAE0] bg-[#F6FBF8] px-4 text-sm font-semibold text-[#047857] transition-colors hover:bg-[#ECFDF5]"
            >
              <Bike className="size-4" />
              Shop Bikes
            </Link>
            <Link
              href="/products?type=part"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#D8EAE0] bg-[#F6FBF8] px-4 text-sm font-semibold text-[#047857] transition-colors hover:bg-[#ECFDF5]"
            >
              <Wrench className="size-4" />
              Shop Parts
            </Link>
          </div>
        </div>

        {fallbackSuggested.length > 0 && (
          <div className="mt-12">
            <h2 className="mb-5 text-lg font-bold tracking-tight text-slate-900">
              Popular in the Trail Emerald Catalog
            </h2>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {fallbackSuggested.map((item) => (
                <ProductCard key={item.slug} product={item} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
