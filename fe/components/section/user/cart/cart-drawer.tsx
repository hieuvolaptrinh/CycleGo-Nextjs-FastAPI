"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRight, LogIn, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react"
import { cn } from "cn"

import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { formatPrice } from "@/lib/storefront/catalog"
import { formatVariantOptionsLabel } from "@/lib/variant-options"

import { CartSuggestions } from "./cart-suggestions"
import { useCart } from "./cart-provider"
import { ProductThumbnail } from "./product-thumbnail"

export interface CartDrawerProps {
  className?: string
}

export function CartDrawer({ className }: CartDrawerProps = {}) {
  const [open, setOpen] = React.useState(false)
  const { cart, mutationItemId, removeItem, status, updateQuantity } = useCart()
  const count = cart.items.reduce((sum, item) => sum + item.quantity, 0)
  const triggerLabel = count ? `Xem nhanh giỏ hàng, ${count} sản phẩm` : "Xem nhanh giỏ hàng"

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={triggerLabel}
            className={cn(
              "relative h-10 gap-2 rounded-full border border-navy-100 bg-white px-3 text-navy-700 shadow-sm hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700",
              className,
            )}
          />
        }
      >
        <ShoppingBag className="size-4" aria-hidden="true" />
        {count > 0 && <Badge className="h-5 min-w-5 rounded-full bg-brand-600 px-1 text-white">{count}</Badge>}
      </SheetTrigger>
      <SheetContent side="right" className="w-full max-w-md gap-0 border-navy-100 bg-white p-0 sm:max-w-md">
        <SheetHeader className="border-b border-navy-100 px-5 py-5 pr-12">
          <SheetTitle className="text-h3 text-navy-900">Giỏ hàng</SheetTitle>
          <SheetDescription className="text-body-sm text-fg-muted">
            {status === "ready" ? `${count} sản phẩm đang được lưu theo tài khoản của bạn.` : "Xem nhanh các sản phẩm đã chọn."}
          </SheetDescription>
        </SheetHeader>

        {status === "loading" && <DrawerLoading />}
        {status === "unauthenticated" && <DrawerSignIn onClose={() => setOpen(false)} />}
        {status === "error" && <DrawerError />}

        {status === "ready" && (
          cart.items.length === 0 ? (
            <DrawerEmpty onClose={() => setOpen(false)} />
          ) : (
            <>
              <ScrollArea className="min-h-0 flex-1">
                <ul className="divide-y divide-navy-100 px-5">
                  {cart.items.map((item) => {
                    const isMutating = mutationItemId === item.id
                    return (
                      <li key={item.id} className="py-4">
                        <div className="flex gap-3">
                          <ProductThumbnail src={item.image_url || undefined} alt={item.product_name} className="size-20 rounded-lg border-navy-100 bg-navy-50" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0"><p className="truncate text-sm font-semibold text-navy-900">{item.product_name}</p><p className="mt-1 text-caption text-fg-muted">{formatVariantOptionsLabel(item, item.sku)}</p></div>
                              <Button type="button" variant="ghost" size="icon-xs" disabled={isMutating} aria-label={`Xóa ${item.product_name}`} className="text-fg-muted hover:bg-danger-50 hover:text-danger-600" onClick={() => void removeItem(item.id).catch(() => undefined)}><Trash2 className="size-3.5" aria-hidden="true" /></Button>
                            </div>
                            <div className="mt-3 flex items-center justify-between gap-2">
                              <div className="inline-flex items-center rounded-md border border-navy-200 bg-navy-50 p-0.5"><Button type="button" variant="ghost" size="icon-xs" disabled={isMutating || item.quantity <= 1 || item.available_quantity <= 0} aria-label={`Giảm số lượng ${item.product_name}`} onClick={() => void updateQuantity(item.id, Math.min(item.quantity - 1, item.available_quantity)).catch(() => undefined)}><Minus className="size-3" aria-hidden="true" /></Button><span className="min-w-7 text-center text-caption font-semibold tabular-nums text-navy-900">{item.quantity}</span><Button type="button" variant="ghost" size="icon-xs" disabled={isMutating || item.quantity >= item.available_quantity} aria-label={`Tăng số lượng ${item.product_name}`} onClick={() => void updateQuantity(item.id, item.quantity + 1).catch(() => undefined)}><Plus className="size-3" aria-hidden="true" /></Button></div>
                              <span className="text-sm font-semibold tabular-nums text-navy-900">{formatPrice(item.line_subtotal_minor)}</span>
                            </div>
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </ScrollArea>
              <SheetFooter className="border-t border-navy-100 bg-bg-subtle px-5 py-4">
                <div className="flex items-center justify-between text-body font-semibold text-navy-900"><span>Tạm tính</span><span className="text-price tabular-nums text-brand-700">{formatPrice(cart.subtotal_minor)}</span></div>
                <Link href="/cart" onClick={() => setOpen(false)} className={cn(buttonVariants({ size: "lg" }), "mt-2 h-11 w-full rounded-lg bg-brand-600 text-white hover:bg-brand-700")}>Xem giỏ hàng <ArrowRight className="size-4" aria-hidden="true" /></Link>
              </SheetFooter>
            </>
          )
        )}
      </SheetContent>
    </Sheet>
  )
}

function DrawerLoading() {
  return <div className="space-y-4 p-5"><Skeleton className="h-20 w-full bg-navy-50" /><Skeleton className="h-20 w-full bg-navy-50" /></div>
}

function DrawerSignIn({ onClose }: { onClose: () => void }) {
  return <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center"><div className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-700"><LogIn className="size-6" aria-hidden="true" /></div><h2 className="mt-4 text-h3 text-navy-900">Đăng nhập để xem giỏ</h2><p className="mt-2 text-body-sm leading-6 text-fg-muted">Giỏ hàng được đồng bộ theo tài khoản của bạn.</p><Link href="/sign-in?next=/cart" onClick={onClose} className={cn(buttonVariants({ size: "lg" }), "mt-6 h-11 rounded-lg bg-brand-600 text-white hover:bg-brand-700")}>Đăng nhập <ArrowRight className="size-4" aria-hidden="true" /></Link></div>
}

function DrawerError() {
  return <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center"><div className="grid size-14 place-items-center rounded-2xl bg-danger-50 text-danger-600"><ShoppingBag className="size-6" aria-hidden="true" /></div><h2 className="mt-4 text-h3 text-navy-900">Không tải được giỏ</h2><p className="mt-2 text-body-sm leading-6 text-fg-muted">Kiểm tra kết nối máy chủ và thử lại ở trang giỏ hàng.</p><Link href="/cart" className="mt-5 text-body-sm font-semibold text-brand-700 hover:underline">Mở trang giỏ hàng</Link></div>
}

function DrawerEmpty({ onClose }: { onClose: () => void }) {
  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="flex flex-col items-center px-6 py-8 text-center">
        <div className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-700">
          <ShoppingBag className="size-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-h3 text-navy-900">Giỏ hàng đang trống</h2>
        <p className="mt-2 text-body-sm leading-6 text-fg-muted">Khám phá các mẫu xe và phụ kiện phù hợp cho bạn.</p>
        <Link href="/products" onClick={onClose}
          className={cn(buttonVariants({ size: "lg" }), "mt-6 h-11 rounded-lg bg-brand-600 text-white hover:bg-brand-700")}>
          Mua sắm ngay <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <CartSuggestions onClose={onClose} />
    </ScrollArea>
  )
}
