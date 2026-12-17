"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Bike,
  Search,
  SearchX,
  SlidersHorizontal,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { products } from "@/lib/storefront/catalog";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  countActiveFilters,
  DEFAULT_CATALOG_FILTERS,
  filterAndSortProducts,
  parseCatalogParams,
  serializeCatalogParams,
  SORT_OPTION_LABELS,
  type CatalogFilterState,
  type CatalogSortOption,
  type ProductTypeFilter,
} from "./catalog-filters";
import { CatalogFilterPanel } from "./catalog-filter-panel";
import { ProductCard } from "./product-card";
import type { StorefrontProduct } from "./types";

const HERO_COPY: Record<
  ProductTypeFilter,
  { badge: string; title: string; subtitle: string }
> = {
  all: {
    badge: "Trail Emerald Collection",
    title: "Bikes & Precision Parts",
    subtitle:
      "Explore trail-ready complete bikes and workshop-grade components engineered for daily commutes, gravel epics, and mountain descents.",
  },
  bike: {
    badge: "Complete Bikes",
    title: "Built to Ride Further",
    subtitle:
      "From agile urban commuters to full-suspension trail rigs—every CycleGo bike is safety-checked and dialed before it reaches your door.",
  },
  part: {
    badge: "Components & Upgrades",
    title: "Precision Bike Parts",
    subtitle:
      "Drivetrains, brakes, wheelsets, and cockpit upgrades vetted for crisp performance and dependable compatibility.",
  },
};

export function CatalogSection() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const allProducts = products as readonly StorefrontProduct[];
  const filters = React.useMemo(
    () => parseCatalogParams(searchParams),
    [searchParams]
  );

  const [searchDraft, setSearchDraft] = React.useState(filters.q);
  const [prevUrlQuery, setPrevUrlQuery] = React.useState(filters.q);
  const [mobileFiltersOpen, setMobileFiltersOpen] = React.useState(false);

  // Sync local search input when URL changes externally (e.g. Back/Forward or Reset)
  if (prevUrlQuery !== filters.q) {
    setPrevUrlQuery(filters.q);
    setSearchDraft(filters.q);
  }

  const commitFilters = React.useCallback(
    (next: CatalogFilterState) => {
      const nextParams = serializeCatalogParams(next);
      const queryString = nextParams.toString();
      const target = queryString ? `${pathname}?${queryString}` : pathname;
      router.replace(target, { scroll: false });
    },
    [pathname, router]
  );

  const updateFilters = React.useCallback(
    (patch: Partial<CatalogFilterState>) => {
      commitFilters({ ...filters, ...patch });
    },
    [commitFilters, filters]
  );

  // Debounce search text -> URL sync
  React.useEffect(() => {
    if (searchDraft === filters.q) return;
    const timer = window.setTimeout(() => {
      commitFilters({ ...filters, q: searchDraft });
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchDraft, filters, commitFilters]);

  const resetFilters = React.useCallback(() => {
    setSearchDraft("");
    commitFilters(DEFAULT_CATALOG_FILTERS);
  }, [commitFilters]);

  // Facets scoped to current product type
  const scopedForFacets = React.useMemo(() => {
    if (filters.type === "all") return allProducts;
    return allProducts.filter((p) => p.type === filters.type);
  }, [allProducts, filters.type]);

  const categories = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of scopedForFacets) {
      counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [scopedForFacets]);

  const brands = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of scopedForFacets) {
      counts.set(p.brand, (counts.get(p.brand) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [scopedForFacets]);

  const filteredProducts = React.useMemo(
    () => filterAndSortProducts(allProducts, filters),
    [allProducts, filters]
  );

  const featuredFallback = React.useMemo(
    () => allProducts.filter((p) => p.featured).slice(0, 3),
    [allProducts]
  );

  const activeFilterCount = countActiveFilters(filters);
  const hero = HERO_COPY[filters.type];

  const activeChips: Array<{ key: string; label: string; onClear: () => void }> =
    [];
  if (filters.q.trim()) {
    activeChips.push({
      key: "q",
      label: `Search: "${filters.q.trim()}"`,
      onClear: () => {
        setSearchDraft("");
        updateFilters({ q: "" });
      },
    });
  }
  if (filters.type !== "all") {
    activeChips.push({
      key: "type",
      label: filters.type === "bike" ? "Type: Bikes" : "Type: Parts",
      onClear: () => updateFilters({ type: "all", category: "" }),
    });
  }
  if (filters.category) {
    activeChips.push({
      key: "category",
      label: `Category: ${filters.category}`,
      onClear: () => updateFilters({ category: "" }),
    });
  }
  if (filters.brand) {
    activeChips.push({
      key: "brand",
      label: `Brand: ${filters.brand}`,
      onClear: () => updateFilters({ brand: "" }),
    });
  }
  if (filters.minPrice || filters.maxPrice) {
    const label =
      filters.minPrice && filters.maxPrice
        ? `Price: $${filters.minPrice}–$${filters.maxPrice}`
        : filters.minPrice
          ? `Price: $${filters.minPrice}+`
          : `Price: Up to $${filters.maxPrice}`;
    activeChips.push({
      key: "price",
      label,
      onClear: () => updateFilters({ minPrice: "", maxPrice: "" }),
    });
  }
  if (filters.inStockOnly) {
    activeChips.push({
      key: "stock",
      label: "In stock only",
      onClear: () => updateFilters({ inStockOnly: false }),
    });
  }
  if (filters.promoOnly) {
    activeChips.push({
      key: "promo",
      label: "Promotion eligible",
      onClear: () => updateFilters({ promoOnly: false }),
    });
  }

  return (
    <div className="min-h-screen bg-[#F6FBF8] text-slate-900">
      {/* Bright Trail Emerald Header */}
      <section className="relative overflow-hidden border-b border-[#D8EAE0] bg-gradient-to-b from-white via-[#F9FDFA] to-[#F2FAF5]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full bg-[#047857]/8 blur-3xl"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink render={<Link href="/" />}>Home</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="font-medium text-[#047857]">
                  Shop
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <div className="mt-4 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <Badge className="mb-3 border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[#047857]">
                <Sparkles className="size-3" />
                {hero.badge}
              </Badge>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                {hero.title}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
                {hero.subtitle}
              </p>
            </div>

            {/* Quick Type Switcher */}
            <div className="inline-flex w-fit items-center gap-1 rounded-xl border border-[#D8EAE0] bg-white p-1 shadow-2xs">
              {(
                [
                  { value: "all", label: "All", icon: null },
                  { value: "bike", label: "Bikes", icon: Bike },
                  { value: "part", label: "Parts", icon: Wrench },
                ] as const
              ).map(({ value, label, icon: Icon }) => {
                const active = filters.type === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() =>
                      updateFilters({ type: value, category: "" })
                    }
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-all",
                      active
                        ? "bg-[#047857] text-white shadow-xs"
                        : "text-slate-600 hover:bg-[#F6FBF8] hover:text-slate-900"
                    )}
                  >
                    {Icon && <Icon className="size-4" />}
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8 lg:py-9">
        {/* Search & Sort Toolbar */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search bikes, parts, brands, or specs..."
              aria-label="Search catalog"
              className="h-10 rounded-xl border-[#D8EAE0] bg-white pr-9 pl-10 text-sm shadow-2xs focus-visible:border-[#047857] focus-visible:ring-[#047857]/20"
            />
            {searchDraft && (
              <button
                type="button"
                onClick={() => {
                  setSearchDraft("");
                  updateFilters({ q: "" });
                }}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-[#F6FBF8] hover:text-slate-700"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2.5 sm:justify-end">
            {/* Mobile Filter Drawer Trigger */}
            <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
              <SheetTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 rounded-xl border-[#D8EAE0] bg-white px-3.5 text-sm font-medium text-slate-700 hover:border-[#047857]/40 hover:bg-[#F6FBF8] lg:hidden"
                  />
                }
              >
                <SlidersHorizontal className="size-4 text-[#047857]" />
                Filters
                {activeFilterCount > 0 && (
                  <span className="ml-1 inline-flex size-5 items-center justify-center rounded-full bg-[#047857] text-[11px] font-semibold text-white">
                    {activeFilterCount}
                  </span>
                )}
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-[86vw] max-w-sm overflow-y-auto border-[#D8EAE0] bg-white p-0"
              >
                <SheetHeader className="border-b border-[#E6F2EC] bg-[#F6FBF8] px-5 py-4">
                  <SheetTitle className="text-slate-900">
                    Refine Catalog
                  </SheetTitle>
                  <SheetDescription className="text-slate-600">
                    Showing {filteredProducts.length} of {allProducts.length}{" "}
                    items
                  </SheetDescription>
                </SheetHeader>
                <div className="p-5">
                  <CatalogFilterPanel
                    filters={filters}
                    categories={categories}
                    brands={brands}
                    activeFilterCount={activeFilterCount}
                    onUpdateFilters={updateFilters}
                    onResetFilters={resetFilters}
                  />
                </div>
              </SheetContent>
            </Sheet>

            {/* Result count (desktop) */}
            <p className="hidden text-sm text-slate-500 sm:block">
              <span className="font-semibold text-slate-900 tabular-nums">
                {filteredProducts.length}
              </span>{" "}
              {filteredProducts.length === 1 ? "result" : "results"}
            </p>

            {/* Sort Select */}
            <Select
              value={filters.sort}
              onValueChange={(value) => {
                if (value) {
                  updateFilters({ sort: value as CatalogSortOption });
                }
              }}
            >
              <SelectTrigger
                aria-label="Sort products"
                className="h-10 min-w-[185px] rounded-xl border-[#D8EAE0] bg-white text-sm font-medium text-slate-700 shadow-2xs focus-visible:border-[#047857] focus-visible:ring-[#047857]/20"
              >
                <SelectValue>
                  {SORT_OPTION_LABELS[filters.sort]}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="end" className="border-[#D8EAE0] bg-white">
                {(
                  Object.entries(SORT_OPTION_LABELS) as Array<
                    [CatalogSortOption, string]
                  >
                ).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Active filter chips */}
        {activeChips.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center gap-2">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onClear}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-medium text-[#065F46] transition-colors hover:border-[#047857] hover:bg-[#D1FAE5]"
              >
                <span>{chip.label}</span>
                <X className="size-3" />
              </button>
            ))}
            <button
              type="button"
              onClick={resetFilters}
              className="px-2 py-1 text-xs font-semibold text-[#047857] hover:underline"
            >
              Clear all
            </button>
          </div>
        )}

        {/* Sidebar + Product Grid */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[264px_minmax(0,1fr)]">
          {/* Desktop Sticky Sidebar */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 rounded-2xl border border-[#D8EAE0] bg-white p-5 shadow-2xs">
              <CatalogFilterPanel
                filters={filters}
                categories={categories}
                brands={brands}
                activeFilterCount={activeFilterCount}
                onUpdateFilters={updateFilters}
                onResetFilters={resetFilters}
              />
            </div>
          </aside>

          {/* Results Area */}
          <div>
            <p className="mb-4 text-xs font-medium text-slate-500 sm:hidden">
              Showing{" "}
              <span className="font-semibold text-slate-900 tabular-nums">
                {filteredProducts.length}
              </span>{" "}
              {filteredProducts.length === 1 ? "product" : "products"}
            </p>

            {filteredProducts.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {filteredProducts.map((product, index) => (
                  <ProductCard
                    key={product.slug}
                    product={product}
                    priority={index < 3}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-[#D8EAE0] bg-white px-6 py-14 text-center shadow-2xs">
                <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#047857]">
                  <SearchX className="size-7" />
                </div>
                <h2 className="mt-4 text-xl font-semibold text-slate-900">
                  No matching bikes or parts found
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                  {filters.q.trim()
                    ? `We couldn't find any products matching "${filters.q.trim()}" with your current filters.`
                    : "Your current filter combination didn't match any items in the catalog."}{" "}
                  Try broadening your price range or clearing a filter.
                </p>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                  <Button
                    type="button"
                    onClick={resetFilters}
                    className="h-10 rounded-xl bg-[#047857] px-5 text-sm font-semibold text-white hover:bg-[#065F46]"
                  >
                    Reset all filters
                  </Button>
                  {filters.type !== "bike" && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        commitFilters({
                          ...DEFAULT_CATALOG_FILTERS,
                          type: "bike",
                        })
                      }
                      className="h-10 rounded-xl border-[#D8EAE0] bg-[#F6FBF8] px-4 text-sm font-medium text-[#047857] hover:bg-[#ECFDF5]"
                    >
                      <Bike className="size-4" />
                      Browse Bikes
                    </Button>
                  )}
                  {filters.type !== "part" && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        commitFilters({
                          ...DEFAULT_CATALOG_FILTERS,
                          type: "part",
                        })
                      }
                      className="h-10 rounded-xl border-[#D8EAE0] bg-[#F6FBF8] px-4 text-sm font-medium text-[#047857] hover:bg-[#ECFDF5]"
                    >
                      <Wrench className="size-4" />
                      Browse Parts
                    </Button>
                  )}
                </div>

                {featuredFallback.length > 0 && (
                  <div className="mt-10 border-t border-[#E6F2EC] pt-8 text-left">
                    <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-[#047857]">
                      Popular Picks You Might Like
                    </h3>
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                      {featuredFallback.map((product) => (
                        <ProductCard key={product.slug} product={product} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
