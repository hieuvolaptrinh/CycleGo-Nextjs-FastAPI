"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Bike, Check, ShoppingBag, Sparkles, Wrench } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatPrice } from "@/lib/storefront/catalog";
import { useShop } from "@/lib/storefront/store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  formatVariantLabel,
  getColorSwatchHex,
  getDefaultVariant,
  getDistinctColors,
  getPrimaryImage,
  getProductPriceRange,
  getProductTotalStock,
  type StorefrontProduct,
} from "./types";

interface ProductCardProps {
  product: StorefrontProduct;
  priority?: boolean;
}

export function ProductCard({ product, priority = false }: ProductCardProps) {
  const { addItem, ready } = useShop();
  const [justAdded, setJustAdded] = React.useState(false);

  const totalStock = getProductTotalStock(product);
  const isOutOfStock = totalStock <= 0;
  const isLowStock = totalStock > 0 && totalStock <= 5;
  const { min, max } = getProductPriceRange(product);
  const primaryImage = getPrimaryImage(product);
  const colors = getDistinctColors(product);
  const defaultVariant = getDefaultVariant(product);
  const hasMultipleVariants = (product.variants?.length ?? 0) > 1;

  const highlightSpecs = React.useMemo(
    () => Object.entries(product.specs ?? {}).slice(0, 2),
    [product.specs]
  );

  const handleQuickAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    if (!ready) return;
    if (!defaultVariant || defaultVariant.stock <= 0) {
      toast.error("Out of stock", {
        description: `${product.name} is currently unavailable.`,
      });
      return;
    }

    const added = addItem(defaultVariant.id, 1);
    if (added) {
      setJustAdded(true);
      const label = formatVariantLabel(defaultVariant);
      toast.success("Added to your bag", {
        description: `${product.name} (${label})`,
      });
      window.setTimeout(() => setJustAdded(false), 1600);
    } else {
      toast.error("Unable to add item", {
        description: "Maximum available stock for this option is already in your bag.",
      });
    }
  };

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border border-[#D8EAE0] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#047857]/40 hover:shadow-[0_14px_34px_-16px_rgba(4,120,87,0.22)]",
        isOutOfStock && "opacity-90"
      )}
    >
      <Link
        href={`/products/${product.slug}`}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-[#F6FBF8]"
      >
        {primaryImage ? (
          <Image
            src={primaryImage}
            alt={product.name}
            fill
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className={cn(
              "object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]",
              isOutOfStock && "grayscale-[35%]"
            )}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[#047857]/40">
            {product.type === "bike" ? (
              <Bike className="size-12" />
            ) : (
              <Wrench className="size-10" />
            )}
          </div>
        )}

        {/* Top badges */}
        <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <Badge className="border border-white/70 bg-white/92 text-[#065F46] shadow-xs backdrop-blur-xs">
            {product.type === "bike" ? (
              <Bike className="size-3" />
            ) : (
              <Wrench className="size-3" />
            )}
            {product.type === "bike" ? "Bike" : "Part"}
          </Badge>
          {product.featured && (
            <Badge className="bg-[#047857] text-white shadow-xs">
              <Sparkles className="size-3" />
              Featured
            </Badge>
          )}
          {product.promotionEligible && (
            <Badge className="border border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]">
              Promo
            </Badge>
          )}
        </div>

        {isOutOfStock && (
          <div className="pointer-events-none absolute right-3 bottom-3">
            <Badge className="bg-slate-900/85 text-white backdrop-blur-xs">
              Out of stock
            </Badge>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
          <span className="truncate uppercase tracking-wider text-[#047857]">
            {product.brand}
          </span>
          <span className="truncate text-slate-400">{product.category}</span>
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="mt-1.5 line-clamp-2 text-base font-semibold leading-snug text-slate-900 transition-colors group-hover:text-[#047857]"
        >
          {product.name}
        </Link>

        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
          {product.description}
        </p>

        {highlightSpecs.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {highlightSpecs.map(([key, value]) => (
              <span
                key={key}
                className="inline-flex max-w-full items-center truncate rounded-md bg-[#F6FBF8] px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-[#D8EAE0]"
              >
                <span className="mr-1 text-slate-400">{key}:</span>
                <span className="truncate">{value}</span>
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto pt-4">
          {/* Colors + stock indicator */}
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {colors.slice(0, 4).map((color) => (
                <span
                  key={color}
                  title={color}
                  className="size-3.5 rounded-full border border-slate-300/80 shadow-2xs"
                  style={{ backgroundColor: getColorSwatchHex(color) }}
                />
              ))}
              {colors.length > 4 && (
                <span className="text-[11px] font-medium text-slate-400">
                  +{colors.length - 4}
                </span>
              )}
            </div>

            <span
              className={cn(
                "inline-flex items-center gap-1.5 text-xs font-medium",
                isOutOfStock
                  ? "text-slate-400"
                  : isLowStock
                    ? "text-amber-700"
                    : "text-[#047857]"
              )}
            >
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  isOutOfStock
                    ? "bg-slate-300"
                    : isLowStock
                      ? "bg-amber-500"
                      : "bg-[#047857]"
                )}
              />
              {isOutOfStock
                ? "Sold out"
                : isLowStock
                  ? `Only ${totalStock} left`
                  : "In stock"}
            </span>
          </div>

          <div className="flex items-end justify-between gap-3 border-t border-[#E6F2EC] pt-3">
            <div>
              {max > min && (
                <span className="block text-[11px] font-medium text-slate-400">
                  From
                </span>
              )}
              <span className="text-lg font-bold tracking-tight text-slate-900 tabular-nums">
                {formatPrice(min)}
              </span>
            </div>

            {hasMultipleVariants ? (
              <Link
                href={`/products/${product.slug}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#047857]/25 bg-[#F6FBF8] px-3 text-xs font-semibold text-[#047857] transition-colors hover:border-[#047857] hover:bg-[#047857] hover:text-white"
              >
                Options
                <ArrowUpRight className="size-3.5" />
              </Link>
            ) : (
              <Button
                type="button"
                size="sm"
                disabled={!ready || isOutOfStock}
                onClick={handleQuickAdd}
                className={cn(
                  "h-9 rounded-lg px-3 text-xs font-semibold shadow-none",
                  justAdded
                    ? "bg-[#065F46] text-white hover:bg-[#065F46]"
                    : "bg-[#047857] text-white hover:bg-[#065F46]"
                )}
              >
                {justAdded ? (
                  <>
                    <Check className="size-3.5" />
                    Added
                  </>
                ) : (
                  <>
                    <ShoppingBag className="size-3.5" />
                    {isOutOfStock ? "Sold Out" : "Add"}
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
