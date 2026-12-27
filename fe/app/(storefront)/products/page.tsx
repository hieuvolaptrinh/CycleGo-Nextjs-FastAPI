import { Suspense } from "react";
import type { Metadata } from "next";
import { CatalogSection } from "@/components/section/user/catalog/catalog-section";
import { CatalogSkeleton } from "@/components/section/user/catalog/catalog-skeleton";

export const metadata: Metadata = {
  title: "Danh mục sản phẩm",
  description:
    "Tìm xe đạp và phụ kiện theo tên, loại sản phẩm và khoảng giá.",
};

export default async function ProductsPage({ searchParams }: PageProps<"/products">) {
  const query = await searchParams;
  return (
    <Suspense key={JSON.stringify(query)} fallback={<CatalogSkeleton />}>
      <CatalogSection searchParams={searchParams} />
    </Suspense>
  );
}
