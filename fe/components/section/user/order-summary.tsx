import Link from "next/link"
import { ProductThumbnail } from "./cart/product-thumbnail"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import type { CustomerOrderDetail } from "@/lib/api/orders"
import { formatVnd } from "@/lib/format"
import { formatVariantOptionsLabel } from "@/lib/variant-options"

export function OrderItems({ order, title }: { order: CustomerOrderDetail; title: string }) {
  return (
    <Card className="border-navy-100 bg-white shadow-sm">
      <CardHeader className="border-b border-navy-100 pb-4">
        <CardTitle className="text-h3 text-navy-900">{title}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ul className="divide-y divide-navy-100">
          {order.items.map(item => (
            <li key={item.variant_id} className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 p-4 sm:flex sm:p-5">
              <ProductThumbnail src={item.image_url ?? undefined} alt="" className="size-16 border-navy-100 bg-navy-50" />
              <div className="min-w-0 flex-1 wrap-anywhere">
                <p className="text-xs text-fg-muted">{item.sku_at_purchase}</p>
                <h3 className="mt-1 font-semibold text-navy-900">
                  {item.product_slug ? <Link className="hover:text-brand-700 hover:underline after:absolute after:inset-0"
                    href={`/products/${encodeURIComponent(item.product_slug)}?variant_id=${item.variant_id}`}>{item.product_name_at_purchase}</Link>
                    : item.product_name_at_purchase}
                </h3>
                <p className="mt-1 text-body-sm text-fg-muted">
                  {[formatVariantOptionsLabel(item, ""), `SL ${item.quantity}`].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="col-span-full flex flex-wrap items-baseline justify-between gap-2 text-right sm:block">
                <p className="text-caption text-fg-muted">{formatVnd(item.unit_price_minor)} / SP</p>
                <p className="text-body font-semibold tabular-nums text-navy-900 sm:mt-1">{formatVnd(item.line_subtotal_minor)}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="border-t border-navy-100 p-4 sm:p-5"><OrderTotals order={order} /></div>
      </CardContent>
    </Card>
  )
}

export function OrderTotals({ order, status }: { order: CustomerOrderDetail; status?: string }) {
  return (
    <dl className="space-y-3 text-body-sm tabular-nums text-fg-muted">
      <div className="flex justify-between gap-4"><dt>Tạm tính</dt><dd>{formatVnd(order.subtotal_minor)}</dd></div>
      {order.discount_minor > 0 && (
        <div className="flex justify-between gap-4 text-success-600">
          <dt className="wrap-anywhere">{order.discounts.map(discount => discount.promotion_name).join(" + ") || "Giảm giá"}</dt>
          <dd className="shrink-0">−{formatVnd(order.discount_minor)}</dd>
        </div>
      )}
      <div className="flex justify-between gap-4"><dt>Phí giao hàng</dt><dd>{formatVnd(order.shipping_fee_minor)}</dd></div>
      <Separator className="bg-navy-100" />
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-body font-semibold text-navy-900">
        <dt>Tổng tiền</dt><dd className="text-price text-brand-700">{formatVnd(order.total_minor)}</dd>
      </div>
      {status && <div className="flex justify-between gap-4 border-t border-navy-100 pt-3">
        <dt>Trạng thái thanh toán</dt><dd className="font-semibold text-navy-900">{status}</dd>
      </div>}
    </dl>
  )
}
