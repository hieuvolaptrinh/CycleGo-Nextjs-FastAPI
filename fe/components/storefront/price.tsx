import { cn } from "cn";
import { formatMoney, type MoneyCurrency } from "@/lib/format";

export { formatMoney, formatVnd, type MoneyCurrency } from "@/lib/format";

export type PriceProps = {
  /** Giá phải trả hiện tại (đơn vị nhỏ nhất). */
  amount?: number;
  /** Giá thấp nhất của SKU khớp bộ lọc → hiển thị "từ X ₫" (thẻ danh sách). */
  minAmount?: number;
  /** Giá gốc trước giảm — chỉ truyền khi đang trong thời gian hiệu lực ưu đãi. */
  originalAmount?: number;
  /** Mức giảm phần trăm → badge "-10%" (cam). */
  discountPercent?: number;
  /** Số tiền tiết kiệm → badge "Tiết kiệm X" (trang chi tiết, theo Figma). */
  savingsAmount?: number;
  /** Đơn vị hiển thị: VI = VND (mặc định), EN = USD. */
  currency?: MoneyCurrency;
  /** sm = thẻ sản phẩm (text-price-sm), md = chi tiết/tóm tắt (text-price). */
  size?: "sm" | "md";
  className?: string;
};

export function Price({
  amount,
  minAmount,
  originalAmount,
  discountPercent,
  savingsAmount,
  currency = "VND",
  size = "md",
  className,
}: PriceProps) {
  const priceClass = size === "sm" ? "text-price-sm" : "text-price";

  if (amount === undefined && minAmount !== undefined) {
    return (
      <p className={cn("tabular-nums text-fg", priceClass, className)}>
        <span className="font-normal">từ </span>
        {formatMoney(minAmount, currency)}
      </p>
    );
  }

  if (amount === undefined) {
    return null;
  }

  const onSale = originalAmount !== undefined && originalAmount > amount;

  return (
    <p className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-0.5", className)}>
      <span className={cn("tabular-nums text-fg", priceClass)}>
        {formatMoney(amount, currency)}
      </span>
      {onSale ? (
        <span className="text-caption tabular-nums text-fg-muted line-through">
          {formatMoney(originalAmount, currency)}
        </span>
      ) : null}
      {onSale && savingsAmount !== undefined ? (
        <span className="rounded-sm border border-border bg-navy-50 px-2 py-0.5 text-caption text-navy-700">
          Tiết kiệm {formatMoney(savingsAmount, currency)}
        </span>
      ) : null}
      {onSale && discountPercent ? (
        <span className="rounded-sm bg-brand-600 px-2 py-0.5 text-caption text-white">
          -{discountPercent}%
        </span>
      ) : null}
    </p>
  );
}
