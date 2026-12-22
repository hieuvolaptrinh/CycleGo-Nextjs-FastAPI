import { Suspense } from "react";
import type { Metadata } from "next";
import { apiRequest, ApiRequestError } from "@/lib/api/client";
import { Price } from "@/components/storefront/price";
import { EmptyState } from "@/components/storefront/empty-state";
import Link from "next/link";
import { notFound } from "next/navigation";
import { products } from "@/lib/storefront/catalog";
import type { StorefrontProduct } from "@/components/section/user/catalog/types";
import { ProductDetailSection } from "@/components/section/user/product-detail/product-detail-section";
import { ProductDetailSkeleton } from "@/components/section/user/product-detail/product-detail-skeleton";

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
    unit_price_minor: number; available_quantity: number; image_urls: string[];
  }[];
};

async function ProductDetailLoader({ params, searchParams }: ProductPageProps) {
  const { slug } = await params;
  const { variant_id: variantId } = await searchParams;
  const demo = catalogProducts.find((item) => item.slug === slug);
  if (demo && !variantId) return <ProductDetailSection key={slug} product={demo} />;

  const query = variantId ? `?variant_id=${encodeURIComponent(String(variantId))}` : "";
  let product: CatalogDetail;
  try {
    product = await apiRequest<CatalogDetail>(`/products/${encodeURIComponent(slug)}${query}`);
  } catch (error) {
    if (error instanceof ApiRequestError && [404, 422].includes(error.status)) notFound();
    return <EmptyState title="Chưa tải được sản phẩm" actionLabel="Về danh mục" actionHref="/products" />;
  }
  const variant = product.variants.find((item) => item.id === product.selected_variant_id);
  if (!variant) notFound();
  const image = variant.image_urls[0] ?? product.image_urls[0];

  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 px-4 py-10">
      <Link href="/products" className="underline">Danh mục sản phẩm</Link>
      <p className="text-fg-muted">{product.category.name}</p>
      <h1 className="text-h1">{product.name}</h1>
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt={product.name} className="max-h-96 rounded-lg object-contain" />
      )}
      <Price amount={variant.unit_price_minor} />
      <p>{[variant.color, variant.size].filter(Boolean).join(" · ")}</p>
      <p>Mã sản phẩm: {variant.sku}</p>
      <p>{variant.available_quantity > 0 ? "Còn hàng" : "Hết hàng"}</p>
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
