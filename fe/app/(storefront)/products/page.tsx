import { Suspense } from "react";
import type { Metadata } from "next";
import { CatalogSection } from "@/components/section/user/catalog/catalog-section";
import { CatalogSkeleton } from "@/components/section/user/catalog/catalog-skeleton";

export const metadata: Metadata = {
  title: "Danh mục sản phẩm",
  description:
    "Tìm xe đạp và phụ kiện theo tên, loại sản phẩm và khoảng giá.",
};

export default function ProductsPage({ searchParams }: PageProps<"/products">) {
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <CatalogResults searchParams={searchParams} />
    </Suspense>
  );
}

async function CatalogResults({ searchParams }: Pick<PageProps<"/products">, "searchParams">) {
  const query = await searchParams;
  return (
    <Suspense key={JSON.stringify(query)} fallback={<CatalogSkeleton />}>
      <CatalogSection searchParams={searchParams} />
    </Suspense>
  );
}
