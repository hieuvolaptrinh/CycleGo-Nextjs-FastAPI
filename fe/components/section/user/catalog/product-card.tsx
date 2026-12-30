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
      toast.error("Hết hàng", {
        description: `${product.name} hiện đã hết hàng.`,
      });
      return;
    }

    const added = addItem(defaultVariant.id, 1);
    if (added) {
      setJustAdded(true);
      const label = formatVariantLabel(defaultVariant);
      toast.success("Đã thêm vào giỏ", {
        description: `${product.name} (${label})`,
      });
      window.setTimeout(() => setJustAdded(false), 1600);
    } else {
      toast.error("Chưa thể thêm vào giỏ", {
        description: "Giỏ hàng đã có đủ số lượng còn lại của phiên bản này.",
      });
    }
  };

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-600/40 hover:shadow-[0_14px_34px_-16px_rgba(19,43,79,0.22)]",
        isOutOfStock && "opacity-90"
      )}
    >
      <Link
        href={`/products/${product.slug}`}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-neutral-50"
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
          <div className="flex h-full w-full items-center justify-center text-brand-700/40">
            {product.type === "bike" ? (
              <Bike className="size-12" />
            ) : (
              <Wrench className="size-10" />
            )}
          </div>
        )}

        {/* Top badges */}
        <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <Badge className="border border-white/70 bg-white/92 text-navy-900 shadow-xs backdrop-blur-xs">
            {product.type === "bike" ? (
              <Bike className="size-3" />
            ) : (
              <Wrench className="size-3" />
            )}
            {product.type === "bike" ? "Xe đạp" : "Phụ kiện"}
          </Badge>
          {product.featured && (
            <Badge className="bg-brand-600 text-white shadow-xs">
              <Sparkles className="size-3" />
              Nổi bật
            </Badge>
          )}
          {product.promotionEligible && (
            <Badge className="border border-brand-200 bg-brand-50 text-brand-700">
              Ưu đãi
            </Badge>
          )}
        </div>

        {isOutOfStock && (
          <div className="pointer-events-none absolute right-3 bottom-3">
            <Badge className="bg-slate-900/85 text-white backdrop-blur-xs">
              Hết hàng
            </Badge>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
          <span className="truncate uppercase tracking-wider text-brand-700">
            {product.brand}
          </span>
          <span className="truncate text-slate-400">{product.category}</span>
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="mt-1.5 line-clamp-2 text-base font-semibold leading-snug text-slate-900 transition-colors group-hover:text-brand-700"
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
                className="inline-flex max-w-full items-center truncate rounded-md bg-neutral-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-neutral-200"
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
                    : "text-brand-700"
              )}
            >
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  isOutOfStock
                    ? "bg-slate-300"
                    : isLowStock
                      ? "bg-amber-500"
                      : "bg-brand-600"
                )}
              />
              {isOutOfStock
                ? "Hết hàng"
                : isLowStock
                  ? `Chỉ còn ${totalStock}`
                  : "Còn hàng"}
            </span>
          </div>

          <div className="flex items-end justify-between gap-3 border-t border-neutral-200 pt-3">
            <div>
              {max > min && (
                <span className="block text-[11px] font-medium text-slate-400">
                  Từ
                </span>
              )}
              <span className="text-lg font-bold tracking-tight text-slate-900 tabular-nums">
                {formatPrice(min)}
              </span>
            </div>

            {hasMultipleVariants ? (
              <Link
                href={`/products/${product.slug}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-brand-600/25 bg-neutral-50 px-3 text-xs font-semibold text-brand-700 transition-colors hover:border-brand-600 hover:bg-brand-600 hover:text-white"
              >
                Tùy chọn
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
                    ? "bg-navy-900 text-white hover:bg-navy-900"
                    : "bg-brand-600 text-white hover:bg-brand-700"
                )}
              >
                {justAdded ? (
                  <>
                    <Check className="size-3.5" />
                    Đã thêm
                  </>
                ) : (
                  <>
                    <ShoppingBag className="size-3.5" />
                    {isOutOfStock ? "Hết hàng" : "Thêm"}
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
