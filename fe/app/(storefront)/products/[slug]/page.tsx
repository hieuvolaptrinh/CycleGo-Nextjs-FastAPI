import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { products } from "@/lib/storefront/catalog";
import type { StorefrontProduct } from "@/components/section/user/catalog/types";
import { ProductDetailSection } from "@/components/section/user/product-detail/product-detail-section";
import { ProductDetailSkeleton } from "@/components/section/user/product-detail/product-detail-skeleton";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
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
      title: "Product Not Found | CycleGo",
      description:
        "The requested bike or component could not be found in the CycleGo catalog.",
    };
  }

  return {
    title: `${product.name} | CycleGo`,
    description: product.description,
  };
}

async function ProductDetailLoader({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = catalogProducts.find((item) => item.slug === slug);

  if (!product) {
    notFound();
  }

  return <ProductDetailSection key={product.slug} product={product} />;
}

export default function ProductDetailPage({ params }: ProductPageProps) {
  return (
    <Suspense fallback={<ProductDetailSkeleton />}>
      <ProductDetailLoader params={params} />
    </Suspense>
  );
}
