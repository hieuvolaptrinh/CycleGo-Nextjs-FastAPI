import { Suspense } from "react";
import type { Metadata } from "next";
import { apiRequest, ApiRequestError } from "@/lib/api/client";
import { Price } from "@/components/storefront/price";
import { EmptyState } from "@/components/storefront/empty-state";
import { storeButtonVariants } from "@/components/storefront/button";
import Link from "next/link";
import { notFound } from "next/navigation";
import { products } from "@/lib/storefront/catalog";
import type { StorefrontProduct } from "@/components/section/user/catalog/types";
import { ProductDetailSection } from "@/components/section/user/product-detail/product-detail-section";
import { ProductDetailSkeleton } from "@/components/section/user/product-detail/product-detail-skeleton";
import { AddToCart } from "@/components/section/user/product-detail/add-to-cart";
import { RefreshStock } from "@/components/section/user/product-detail/refresh-stock";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ variant_id?: string | string[] }>;
}

const catalogProducts = products as readonly StorefrontProduct[];

export function generateStaticParams() {
  return catalogProducts.map((product) => ({
    slug: product.slug,
  }));
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = catalogProducts.find((item) => item.slug === slug);

  if (!product) {
    return {
      title: "Chi tiết sản phẩm",
      description: "Xem sản phẩm, giá và tình trạng còn hàng tại CycleGo.",
    };
  }

  return {
    title: product.name,
    description: product.description,
  };
}

type CatalogDetail = {
  name: string;
  category: { name: string };
  image_urls: string[];
  selected_variant_id: number;
  variants: {
    id: number; sku: string; color: string | null; size: string | null;
    unit_price_minor: number; final_price_minor: number; discount_minor: number;
    promotion_name: string | null; available_quantity: number; image_urls: string[];
  }[];
};

async function ProductDetailLoader({ params, searchParams }: ProductPageProps) {
  const { slug } = await params;
  const { variant_id: variantId } = await searchParams;
  const demo = catalogProducts.find((item) => item.slug === slug);
  if (demo && !variantId) return <ProductDetailSection key={slug} product={demo} />;

  const query = variantId ? `?variant_id=${encodeURIComponent(String(variantId))}` : "";
  const productPath = `/products/${encodeURIComponent(slug)}`;
  let product: CatalogDetail;
  try {
    product = await apiRequest<CatalogDetail>(productPath + query);
  } catch (error) {
    if (error instanceof ApiRequestError && [404, 422].includes(error.status)) notFound();
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-10">
        <EmptyState title="Chưa tải được sản phẩm" description="Kiểm tra kết nối rồi thử tải lại sản phẩm này.">
          <a className={storeButtonVariants({ variant: "secondary" })} href={productPath + query}>Thử lại</a>
          <Link className="inline-flex min-h-11 items-center underline" href="/products">Về danh mục</Link>
        </EmptyState>
      </main>
    );
  }
  const variant = product.variants.find((item) => item.id === product.selected_variant_id);
  if (!variant) notFound();
  const image = variant.image_urls[0] ?? product.image_urls[0];
  const available = product.variants.find((item) => item.available_quantity > 0);

  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 px-4 py-10">
      <RefreshStock />
      <Link href="/products" className="underline">Danh mục sản phẩm</Link>
      <p className="text-fg-muted">{product.category.name}</p>
      <h1 className="text-h1">{product.name}</h1>
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt={product.name} className="max-h-96 rounded-lg object-contain" />
      )}
      <Price
        amount={variant.final_price_minor}
        originalAmount={variant.unit_price_minor}
      />
      {variant.discount_minor > 0 && variant.promotion_name ? (
        <p className="text-body-sm text-brand-700">Đang áp dụng: {variant.promotion_name}</p>
      ) : null}
      <p>{[variant.color, variant.size].filter(Boolean).join(" · ")}</p>
      <p>Mã sản phẩm: {variant.sku}</p>
      <nav aria-label="Chọn phiên bản" className="flex flex-wrap gap-2">
        {product.variants.map((option) => (
          <Link key={option.id} href={`${productPath}?variant_id=${option.id}`}
            aria-current={option.id === variant.id ? "page" : undefined}
            scroll={false}
            className={`rounded-md border px-4 py-3 ${option.id === variant.id ? "border-brand-600 bg-brand-50 font-semibold" : "border-navy-100"}`}>
            {[option.size, option.color].filter(Boolean).join(" · ") || option.sku}
            {option.available_quantity === 0 ? " — Hết hàng" : ""}
          </Link>
        ))}
      </nav>
      <AddToCart key={variant.id} variantId={variant.id} availableQuantity={variant.available_quantity} />
      {variant.available_quantity > 0 ? <p>Còn hàng</p> : (
        <EmptyState
          title="Hết hàng"
          description={available
            ? `Phiên bản này đã hết hàng. Bạn có thể xem ${[available.color, available.size].filter(Boolean).join(" · ") || available.sku}.`
            : "Sản phẩm này đã hết hàng. Hãy xem các sản phẩm khác trong danh mục."}
          actionLabel={available ? "Xem phiên bản còn hàng" : "Về danh mục"}
          actionHref={available ? `${productPath}?variant_id=${available.id}` : "/products"}
        />
      )}
    </main>
  );
}

export default function ProductDetailPage(props: ProductPageProps) {
  return (
    <Suspense fallback={<ProductDetailSkeleton />}>
      <ProductDetailLoader {...props} />
    </Suspense>
  );
}
