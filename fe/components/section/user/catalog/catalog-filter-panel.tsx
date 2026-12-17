"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import type { CatalogFilterState, ProductTypeFilter } from "./catalog-filters";

interface FacetOption {
  label: string;
  count: number;
}

interface CatalogFilterPanelProps {
  filters: CatalogFilterState;
  categories: FacetOption[];
  brands: FacetOption[];
  activeFilterCount: number;
  onUpdateFilters: (patch: Partial<CatalogFilterState>) => void;
  onResetFilters: () => void;
}

const PRICE_PRESETS: Array<{ label: string; min: string; max: string }> = [
  { label: "Under $150", min: "", max: "150" },
  { label: "$150 – $500", min: "150", max: "500" },
  { label: "$500 – $1,500", min: "500", max: "1500" },
  { label: "$1,500+", min: "1500", max: "" },
];

const TYPE_OPTIONS: Array<{ value: ProductTypeFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "bike", label: "Bikes" },
  { value: "part", label: "Parts" },
];

export function CatalogFilterPanel({
  filters,
  categories,
  brands,
  activeFilterCount,
  onUpdateFilters,
  onResetFilters,
}: CatalogFilterPanelProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold tracking-tight text-slate-900">
          Filters
          {activeFilterCount > 0 && (
            <span className="ml-2 inline-flex size-5 items-center justify-center rounded-full bg-[#047857] text-[11px] font-semibold text-white">
              {activeFilterCount}
            </span>
          )}
        </h2>
        {activeFilterCount > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onResetFilters}
            className="text-xs font-medium text-[#047857] hover:bg-[#ECFDF5] hover:text-[#065F46]"
          >
            <RotateCcw className="size-3" />
            Reset
          </Button>
        )}
      </div>

      {/* Type selector */}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Product Type
        </p>
        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#F6FBF8] p-1 ring-1 ring-[#D8EAE0]">
          {TYPE_OPTIONS.map((option) => {
            const active = filters.type === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() =>
                  onUpdateFilters({
                    type: option.value,
                    category: "",
                  })
                }
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all",
                  active
                    ? "bg-[#047857] text-white shadow-xs"
                    : "text-slate-600 hover:bg-white hover:text-slate-900"
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <Separator className="bg-[#E6F2EC]" />

      {/* Category facet */}
      {categories.length > 0 && (
        <>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Category
              </p>
              {filters.category && (
                <button
                  type="button"
                  onClick={() => onUpdateFilters({ category: "" })}
                  className="text-[11px] font-medium text-[#047857] hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex flex-col gap-1">
              {categories.map((cat) => {
                const selected =
                  filters.category.toLowerCase() === cat.label.toLowerCase();
                return (
                  <button
                    key={cat.label}
                    type="button"
                    onClick={() =>
                      onUpdateFilters({
                        category: selected ? "" : cat.label,
                      })
                    }
                    className={cn(
                      "flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors",
                      selected
                        ? "bg-[#ECFDF5] font-semibold text-[#047857] ring-1 ring-[#047857]/25"
                        : "text-slate-700 hover:bg-[#F6FBF8] hover:text-slate-900"
                    )}
                  >
                    <span className="truncate">{cat.label}</span>
                    <span
                      className={cn(
                        "ml-2 text-xs tabular-nums",
                        selected ? "text-[#047857]" : "text-slate-400"
                      )}
                    >
                      {cat.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <Separator className="bg-[#E6F2EC]" />
        </>
      )}

      {/* Brand facet */}
      {brands.length > 0 && (
        <>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Brand
              </p>
              {filters.brand && (
                <button
                  type="button"
                  onClick={() => onUpdateFilters({ brand: "" })}
                  className="text-[11px] font-medium text-[#047857] hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex flex-col gap-1">
              {brands.map((brand) => {
                const selected =
                  filters.brand.toLowerCase() === brand.label.toLowerCase();
                return (
                  <button
                    key={brand.label}
                    type="button"
                    onClick={() =>
                      onUpdateFilters({
                        brand: selected ? "" : brand.label,
                      })
                    }
                    className={cn(
                      "flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors",
                      selected
                        ? "bg-[#ECFDF5] font-semibold text-[#047857] ring-1 ring-[#047857]/25"
                        : "text-slate-700 hover:bg-[#F6FBF8] hover:text-slate-900"
                    )}
                  >
                    <span className="truncate">{brand.label}</span>
                    <span
                      className={cn(
                        "ml-2 text-xs tabular-nums",
                        selected ? "text-[#047857]" : "text-slate-400"
                      )}
                    >
                      {brand.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <Separator className="bg-[#E6F2EC]" />
        </>
      )}

      {/* Price range */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Price Range
          </p>
          {(filters.minPrice || filters.maxPrice) && (
            <button
              type="button"
              onClick={() => onUpdateFilters({ minPrice: "", maxPrice: "" })}
              className="text-[11px] font-medium text-[#047857] hover:underline"
            >
              Clear
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="catalog-min-price" className="sr-only">
              Minimum price
            </label>
            <Input
              id="catalog-min-price"
              type="number"
              min={0}
              inputMode="numeric"
              placeholder="Min $"
              value={filters.minPrice}
              onChange={(e) =>
                onUpdateFilters({
                  minPrice: e.target.value.replace(/[^0-9]/g, ""),
                })
              }
              className="h-9 border-[#D8EAE0] bg-white text-sm focus-visible:border-[#047857] focus-visible:ring-[#047857]/20"
            />
          </div>
          <div>
            <label htmlFor="catalog-max-price" className="sr-only">
              Maximum price
            </label>
            <Input
              id="catalog-max-price"
              type="number"
              min={0}
              inputMode="numeric"
              placeholder="Max $"
              value={filters.maxPrice}
              onChange={(e) =>
                onUpdateFilters({
                  maxPrice: e.target.value.replace(/[^0-9]/g, ""),
                })
              }
              className="h-9 border-[#D8EAE0] bg-white text-sm focus-visible:border-[#047857] focus-visible:ring-[#047857]/20"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PRICE_PRESETS.map((preset) => {
            const active =
              filters.minPrice === preset.min &&
              filters.maxPrice === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  onUpdateFilters(
                    active
                      ? { minPrice: "", maxPrice: "" }
                      : { minPrice: preset.min, maxPrice: preset.max }
                  )
                }
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-[#047857] bg-[#047857] text-white"
                    : "border-[#D8EAE0] bg-[#F6FBF8] text-slate-600 hover:border-[#047857]/40 hover:text-[#047857]"
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <Separator className="bg-[#E6F2EC]" />

      {/* Availability & offers */}
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Availability & Offers
        </p>

        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700 select-none">
          <Checkbox
            checked={filters.inStockOnly}
            onCheckedChange={(checked) =>
              onUpdateFilters({ inStockOnly: Boolean(checked) })
            }
            className="border-[#B7D7C7] data-checked:border-[#047857] data-checked:bg-[#047857]"
          />
          <span>In stock only</span>
        </label>

        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700 select-none">
          <Checkbox
            checked={filters.promoOnly}
            onCheckedChange={(checked) =>
              onUpdateFilters({ promoOnly: Boolean(checked) })
            }
            className="border-[#B7D7C7] data-checked:border-[#047857] data-checked:bg-[#047857]"
          />
          <span>Promotion eligible</span>
        </label>
      </div>
    </div>
  );
}
