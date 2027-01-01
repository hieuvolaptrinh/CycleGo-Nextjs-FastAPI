"use client"

import Link from "next/link"
import {
  ArrowLeft,
  ArrowRight,
  LogIn,
  Minus,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
} from "lucide-react"
import { cn } from "cn"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { formatPrice } from "@/lib/storefront/catalog"
import { getOptionEntries, isColorAxisName, isSizeAxisName, resolveColorHex } from "@/lib/variant-options"

import { CartPromotionRows, useCartQuote } from "./cart-promotions"
import { CartSuggestions } from "./cart-suggestions"
import { useCart } from "./cart-provider"
import { ProductThumbnail } from "./product-thumbnail"

export function CartSection() {
  const {
    cart,
    error,
    mutationItemId,
    refresh,
    removeItem,
    status,
    updateQuantity,
  } = useCart()
  const count = cart.items.reduce((sum, item) => sum + item.quantity, 0)
  const exceedsStock = cart.items.some(item => item.quantity > item.available_quantity)
  const promo = useCartQuote(cart)

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-bg-subtle pb-16">
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        <nav aria-label="Đường dẫn" className="mb-5 flex items-center gap-2 text-caption text-fg-muted">
          <Link href="/" className="hover:text-brand-700 hover:underline">Trang chủ</Link>
          <span aria-hidden="true">/</span>
          <span className="text-navy-700">Giỏ hàng</span>
        </nav>

        <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-h1 text-navy-900">Giỏ hàng</h1>
              {status === "ready" && (
                <Badge className="rounded-full bg-brand-100 text-brand-900">
                  {count} {count === 1 ? "sản phẩm" : "sản phẩm"}
                </Badge>
              )}
            </div>
            <p className="mt-1 text-body-sm text-fg-muted">
              Xem lại biến thể, số lượng và tạm tính trước khi xác nhận đơn.
            </p>
          </div>
          <Link
            href="/products"
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "h-11 border-navy-200 bg-white px-4 text-navy-700 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700",
            )}
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Tiếp tục mua sắm
          </Link>
        </div>

        {status === "loading" && <CartLoading />}
        {status === "unauthenticated" && <SignInRequired />}
        {status === "error" && <CartFailure message={error} onRetry={() => void refresh()} />}

        {status === "ready" && (
          <>
            {error && (
              <Alert className="mb-5 border-danger-600/20 bg-danger-50 text-navy-900">
                <AlertTitle>Chưa thể cập nhật giỏ hàng</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {cart.items.length === 0 ? (
              <EmptyCart />
            ) : (
              <div className="grid items-start gap-6 lg:grid-cols-12">
                <section aria-labelledby="cart-items-heading" className="space-y-4 lg:col-span-8">
                  <div className="flex items-center justify-between">
                    <h2 id="cart-items-heading" className="text-h3 text-navy-900">Sản phẩm đã chọn</h2>
                    <span className="text-body-sm text-fg-muted">Giá được cập nhật từ hệ thống</span>
                  </div>
                  <ul className="space-y-4">
                    {cart.items.map((item) => {
                      const isMutating = mutationItemId === item.id
                      const stockMessage = item.available_quantity > 0
                        ? `Còn ${item.available_quantity} sản phẩm`
                        : "Tạm hết hàng"
                      return (
                        <li key={item.id}>
                          <Card className="overflow-hidden border-navy-100 bg-white shadow-sm">
                            <CardContent className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-4 p-4 sm:flex sm:p-5">
                              <ProductThumbnail
                                src={item.image_url || undefined}
                                alt={item.product_name}
                                className="size-24 rounded-lg border-navy-100 bg-navy-50 sm:size-32 sm:shrink-0"
                              />
                              <div className="contents min-w-0 flex-1 flex-col gap-4 [overflow-wrap:anywhere] sm:flex">
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="text-caption font-semibold tracking-wide text-brand-700 uppercase">{item.sku}</p>
                                    <h3 className="mt-1 text-h3 text-navy-900">{item.product_name}</h3>
                                    <div className="mt-2 flex flex-wrap gap-2">
                                      {getOptionEntries(item).map(([axis, value]) => (
                                        <Badge key={axis} variant="secondary" className="inline-flex items-center gap-1.5 rounded-md bg-navy-50 text-navy-700">
                                          {isColorAxisName(axis) && (
                                            <span
                                              aria-hidden="true"
                                              className="size-2.5 rounded-full ring-1 ring-black/15"
                                              style={{ backgroundColor: resolveColorHex(value, item.color_hex) }}
                                            />
                                          )}
                                          {isSizeAxisName(axis) ? `Cỡ ${value}` : isColorAxisName(axis) ? value : `${axis}: ${value}`}
                                        </Badge>
                                      ))}
                                      <Badge
                                        variant="outline"
                                        className={cn(
                                          "rounded-md",
                                          item.available_quantity > 0
                                            ? "border-success-600/20 bg-success-50 text-success-600"
                                            : "border-danger-600/20 bg-danger-50 text-danger-600",
                                        )}
                                      >
                                        {stockMessage}
                                      </Badge>
                                    </div>
                                  </div>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    disabled={isMutating}
                                    aria-label={`Xóa ${item.product_name} khỏi giỏ`}
                                    className="size-11 shrink-0 text-fg-muted hover:bg-danger-50 hover:text-danger-600"
                                    onClick={() => void removeItem(item.id).catch(() => undefined)}
                                  >
                                    <Trash2 className="size-4" aria-hidden="true" />
                                  </Button>
                                </div>

                                <div className="col-span-full flex flex-wrap items-end justify-between gap-4 border-t border-navy-100 pt-4">
                                  <div>
                                    <p className="mb-1 text-caption text-fg-muted">Số lượng</p>
                                    <div className="inline-flex items-center rounded-lg border border-navy-200 bg-navy-50 p-1">
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon" className="size-11"
                                        disabled={isMutating || item.quantity <= 1 || item.available_quantity <= 0}
                                        aria-label={`Giảm số lượng ${item.product_name}`}
                                        onClick={() => void updateQuantity(item.id, Math.min(item.quantity - 1, item.available_quantity)).catch(() => undefined)}
                                      >
                                        <Minus className="size-3.5" aria-hidden="true" />
                                      </Button>
                                      <span className="min-w-8 px-1 text-center text-sm font-semibold tabular-nums text-navy-900" aria-live="polite">
                                        {item.quantity}
                                      </span>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon" className="size-11"
                                        disabled={isMutating || item.quantity >= item.available_quantity}
                                        aria-label={`Tăng số lượng ${item.product_name}`}
                                        onClick={() => void updateQuantity(item.id, item.quantity + 1).catch(() => undefined)}
                                      >
                                        <Plus className="size-3.5" aria-hidden="true" />
                                      </Button>
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <p className="text-caption text-fg-muted">{formatPrice(item.unit_price_minor)} / sản phẩm</p>
                                    <p className="mt-1 text-price font-semibold tabular-nums text-navy-900">{formatPrice(item.line_subtotal_minor)}</p>
                                  </div>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        </li>
                      )
                    })}
                  </ul>
                </section>

                <aside className="lg:col-span-4 lg:sticky lg:top-24">
                  <Card className="border-navy-100 bg-white shadow-sm">
                    <CardHeader className="border-b border-navy-100 pb-4">
                      <CardTitle className="text-h3 text-navy-900">Tóm tắt đơn hàng</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 pt-5">
                      <div className="flex items-center justify-between text-body-sm text-fg-muted">
                        <span>Tạm tính ({count} sản phẩm)</span>
                        <span className="font-medium tabular-nums text-navy-900">{formatPrice(cart.subtotal_minor)}</span>
                      </div>
                      <CartPromotionRows quote={promo.quote} loading={promo.loading} failed={promo.failed} onRetry={promo.retry} />
                      <p className="rounded-lg bg-navy-50 px-3 py-2 text-caption leading-5 text-navy-700">
                        Phí giao hàng được tính ở bước xác nhận đơn.
                      </p>
                      <Separator className="bg-navy-100" />
                      <div className="flex items-baseline justify-between gap-4">
                        <span className="text-body font-semibold text-navy-900">Tổng tạm tính</span>
                        <span className="text-price tabular-nums text-brand-700">{formatPrice(promo.quote?.total_minor ?? cart.subtotal_minor)}</span>
                      </div>
                      {exceedsStock ? (
                        <p role="alert" className="text-body-sm text-danger-600">
                          Số lượng vượt tồn kho. Vui lòng giảm số lượng hoặc xóa sản phẩm hết hàng trước khi đặt đơn.
                        </p>
                      ) : (
                        <Link
                          href="/checkout"
                          className={cn(
                            buttonVariants({ size: "lg" }),
                            "h-12 w-full rounded-lg bg-brand-600 text-sm font-semibold text-white hover:bg-brand-700",
                          )}
                        >
                          Tiếp tục xác nhận đơn <ArrowRight className="size-4" aria-hidden="true" />
                        </Link>
                      )}
                      <p className="text-center text-caption text-fg-muted">Giá và tồn kho sẽ được kiểm tra lại khi đặt đơn.</p>
                    </CardContent>
                  </Card>
                </aside>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  )
}

function CartLoading() {
  return (
    <div className="grid gap-6 lg:grid-cols-12" aria-label="Đang tải giỏ hàng">
      <div className="space-y-4 lg:col-span-8">
        {[0, 1].map((index) => (
          <Card key={index} className="border-navy-100 bg-white"><CardContent className="flex gap-4 p-5"><Skeleton className="size-28 rounded-lg bg-navy-50" /><div className="flex-1 space-y-3"><Skeleton className="h-4 w-24 bg-navy-50" /><Skeleton className="h-6 w-2/3 bg-navy-50" /><Skeleton className="h-9 w-28 bg-navy-50" /></div></CardContent></Card>
        ))}
      </div>
      <Card className="h-64 border-navy-100 bg-white lg:col-span-4"><CardContent className="space-y-4 p-5"><Skeleton className="h-6 w-40 bg-navy-50" /><Skeleton className="h-4 w-full bg-navy-50" /><Skeleton className="h-12 w-full bg-navy-50" /></CardContent></Card>
    </div>
  )
}

function SignInRequired() {
  return (
    <Card className="mx-auto max-w-xl border-navy-100 bg-white text-center shadow-sm">
      <CardContent className="flex flex-col items-center p-8 sm:p-12">
        <div className="grid size-16 place-items-center rounded-2xl bg-brand-50 text-brand-700"><LogIn className="size-7" aria-hidden="true" /></div>
        <h2 className="mt-5 text-h2 text-navy-900">Đăng nhập để xem giỏ hàng</h2>
        <p className="mt-2 max-w-md text-body-sm leading-6 text-fg-muted">Giỏ hàng được lưu theo tài khoản để bạn có thể quay lại tiếp tục mua sắm.</p>
        <Link href="/sign-in?next=/cart" className={cn(buttonVariants({ size: "lg" }), "mt-6 h-11 rounded-lg bg-brand-600 px-6 text-white hover:bg-brand-700")}>
          Đăng nhập <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </CardContent>
    </Card>
  )
}

function CartFailure({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  return (
    <Card className="mx-auto max-w-xl border-danger-600/20 bg-white text-center shadow-sm">
      <CardContent className="flex flex-col items-center p-8 sm:p-12">
        <div className="grid size-16 place-items-center rounded-2xl bg-danger-50 text-danger-600"><Package className="size-7" aria-hidden="true" /></div>
        <h2 className="mt-5 text-h2 text-navy-900">Không tải được giỏ hàng</h2>
        <p className="mt-2 text-body-sm leading-6 text-fg-muted">{message || "Hãy thử lại sau ít phút."}</p>
        <Button type="button" size="lg" onClick={onRetry} className="mt-6 h-11 rounded-lg bg-brand-600 px-6 text-white hover:bg-brand-700">
          <RefreshCw className="size-4" aria-hidden="true" /> Thử lại
        </Button>
      </CardContent>
    </Card>
  )
}

function EmptyCart() {
  return (
    <div className="space-y-8">
      <Card className="border-navy-100 bg-white text-center shadow-sm"><CardContent className="mx-auto flex max-w-lg flex-col items-center p-8 sm:p-14"><div className="grid size-20 place-items-center rounded-3xl bg-brand-50 text-brand-700"><ShoppingBag className="size-9" aria-hidden="true" /></div><h2 className="mt-5 text-h2 text-navy-900">Giỏ hàng của bạn đang trống</h2><p className="mt-2 text-body-sm leading-6 text-fg-muted">Khám phá xe đạp và phụ kiện phù hợp cho hành trình tiếp theo của bạn.</p><Link href="/products" className={cn(buttonVariants({ size: "lg" }), "mt-7 h-11 rounded-lg bg-brand-600 px-6 text-white hover:bg-brand-700")}>Khám phá sản phẩm <ArrowRight className="size-4" aria-hidden="true" /></Link></CardContent></Card>
      <CartSuggestions />
    </div>
  )
}
