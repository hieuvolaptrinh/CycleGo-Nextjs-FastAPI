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
  // No key here: changing a filter keeps the page and reloads only the results.
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <CatalogSection searchParams={searchParams} />
    </Suspense>
  );
}
