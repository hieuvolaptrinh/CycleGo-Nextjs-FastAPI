import { Suspense } from "react";
import type { Metadata } from "next";
import { apiRequest, ApiRequestError } from "@/lib/api/client";
import { EmptyState } from "@/components/storefront/empty-state";
import { storeButtonVariants } from "@/components/storefront/button";
import Link from "next/link";
import { notFound } from "next/navigation";
import { products } from "@/lib/storefront/catalog";
import type { StorefrontProduct } from "@/components/section/user/catalog/types";
import { ProductDetailSection } from "@/components/section/user/product-detail/product-detail-section";
import { ProductDetailSkeleton } from "@/components/section/user/product-detail/product-detail-skeleton";
import { AddOns } from "@/components/section/user/product-detail/add-ons";
import { ProductDetailView, type CatalogDetail } from "@/components/section/user/product-detail/product-detail-view";
import { readProducts } from "@/components/section/user/catalog/catalog-data";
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

async function AccessoryAddOns({ slug }: { slug: string }) {
  const { data } = await readProducts(new URLSearchParams({ product_type: "accessory", in_stock: "true", page_size: "4" }));
  const products = (data?.items ?? []).filter((item) => item.slug !== slug).slice(0, 3);
  return products.length > 0 ? <AddOns products={products} /> : null;
}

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
  if (!product.variants.some((item) => item.id === product.selected_variant_id)) notFound();

  return (
    <>
      <RefreshStock />
      <ProductDetailView key={product.slug} product={product}>
        <Suspense fallback={null}><AccessoryAddOns slug={product.slug} /></Suspense>
      </ProductDetailView>
    </>
  );
}

export default function ProductDetailPage(props: ProductPageProps) {
  return (
    <Suspense fallback={<ProductDetailSkeleton />}>
      <ProductDetailLoader {...props} />
    </Suspense>
  );
}
