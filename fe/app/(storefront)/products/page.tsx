import { Suspense } from "react";
import type { Metadata } from "next";
import { CatalogSection } from "@/components/section/user/catalog/catalog-section";
import { CatalogSkeleton } from "@/components/section/user/catalog/catalog-skeleton";

export const metadata: Metadata = {
  title: "Shop Bikes & Parts | CycleGo",
  description:
    "Browse CycleGo's Trail Emerald catalog of complete bikes and precision components with search, filtering, and instant sorting.",
};

export default function ProductsPage() {
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <CatalogSection />
    </Suspense>
  );
}
