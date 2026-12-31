import { Bike, Star } from "lucide-react";
import Link from "next/link";

import { cn } from "cn";
import { StockBadge } from "@/components/storefront/badge";
import { Price } from "@/components/storefront/price";

/**
 * ProductCard — mẫu thẻ danh mục theo chuẩn UI Figma Velohaus (HN02 · #137),
 * khớp contract BE `GET /api/v1/products` → `ProductCard`
 * (be/app/schema/product_schema.py): giá là khoảng SKU khớp bộ lọc
 * (min/max_price_minor), `matched_variant_id` chuyển thành `?variant_id=`.
 * Bố cục: ảnh 3:2 full-bleed đầu thẻ · dòng phân loại in hoa + badge giảm giá
 * bên phải dưới ảnh · tên đậm · sao đánh giá · giá sale trái / giá gốc gạch
 * ngang phải. Hover ≥ md: shadow-md, không đổi bố cục.
 * Đánh giá sao là UI-ready: BE chưa có trường rating — chỉ hiển thị khi có dữ liệu.
 */
export type StoreProductCardModel = {
  id: number;
  name: string;
  slug: string;
  product_type: "bicycle" | "accessory";
  category: { id: number; name: string; slug: string };
  brand?: { id: number; name: string; slug: string } | null;
  image_url: string | null;
  min_price_minor: number;
  /** Giá thấp nhất sau ưu đãi đang hiệu lực (BE tính); thiếu thì dùng min_price_minor. */
  min_final_price_minor?: number;
  matched_final_price_minor?: number;
  max_price_minor: number;
  in_stock: boolean;
  matching_in_stock: boolean;
  matched_variant_id: number;
};

export type ProductCardExtras = {
  /** Điểm trung bình + số lượt đánh giá — BE chưa trả trường này (HN07/PROD). */
  rating?: { score: number; count: number };
  /** Giá đang sale theo đợt ưu đãi (minor) — thiếu thì hiển thị giá thường. */
  salePriceMinor?: number;
  /** Mức giảm phần trăm → badge cam "-X%" bên phải dòng phân loại. */
  discountPercent?: number;
  /** Đơn vị hiển thị: VI = VND (mặc định), EN = USD. */
  currency?: "VND" | "USD";
};

export function ProductCard({
  product,
  rating,
  salePriceMinor,
  discountPercent,
  currency = "VND",
  href = `/products/${product.slug}?variant_id=${product.matched_variant_id}`,
  className,
}: {
  product: StoreProductCardModel;
  href?: string | null;
} & ProductCardExtras & { className?: string }) {
  const Wrapper = href ? Link : "article";
  const isRange = product.min_price_minor < product.max_price_minor;
  const finalPriceMinor = salePriceMinor ?? product.min_final_price_minor;

  return (
    <Wrapper
      href={href ?? ""}
      data-slot="store-product-card"
      aria-label={product.name}
      className={cn(
        "group flex flex-col overflow-hidden rounded-lg border border-border bg-bg transition-shadow outline-none",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
        "md:hover:shadow-md",
        className,
      )}
    >
      <div className="relative aspect-[3/2] w-full bg-neutral-100">
        {product.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image_url}
            alt={product.name}
            loading="lazy"
            className={cn(
              "size-full object-cover transition-transform duration-150 md:group-hover:scale-[1.02]",
              !product.in_stock && "opacity-60",
            )}
          />
        ) : (
          <div
            aria-hidden="true"
            className={cn(
              "grid size-full place-items-center text-fg-muted",
              !product.in_stock && "opacity-60",
            )}
          >
            <Bike className="size-10" />
          </div>
        )}
        <div className="absolute top-2 left-2">
          <StockBadge inStock={product.in_stock} />
        </div>
      </div>

      <div className="flex flex-col gap-1 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-caption uppercase tracking-wide text-fg-muted">
            {product.category.name}
            {product.brand ? ` · ${product.brand.name}` : ""}
          </p>
          {discountPercent ? (
            <span className="shrink-0 rounded-sm bg-brand-600 px-2 py-0.5 text-caption font-medium text-white">
              -{discountPercent}%
            </span>
          ) : null}
        </div>

        <h3 className="line-clamp-2 text-body font-bold text-fg">{product.name}</h3>

        {rating ? (
          <p className="flex items-center gap-1 text-caption text-fg-muted">
            <Star aria-hidden="true" className="size-3.5 fill-fg text-fg" />
            <span className="tabular-nums">
              {rating.score.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}
            </span>
            <span>({rating.count})</span>
          </p>
        ) : null}

        <div className="mt-1">
          {finalPriceMinor !== undefined && finalPriceMinor < product.min_price_minor ? (
            <Price
              size="sm"
              currency={currency}
              amount={finalPriceMinor}
              originalAmount={product.min_price_minor}
            />
          ) : isRange ? (
            <Price size="sm" currency={currency} minAmount={product.min_price_minor} />
          ) : (
            <Price size="sm" currency={currency} amount={product.min_price_minor} />
          )}
        </div>
      </div>
    </Wrapper>
  );
}
