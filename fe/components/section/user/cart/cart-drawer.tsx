"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
} from "lucide-react"
import { cn } from "cn"

import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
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
import { useShop } from "@/lib/storefront/store"

import { ProductThumbnail } from "./product-thumbnail"
import {
  analyzePromoEligibility,
  COMBO_DISCOUNT_AMOUNT,
  formatProductType,
  isBikeProduct,
} from "./promo-helpers"

export interface CartDrawerProps {
  className?: string
}

export function CartDrawer({ className }: CartDrawerProps = {}) {
  const [open, setOpen] = React.useState(false)
  const { ready, lines, total, setQuantity, removeItem, count } = useShop()

  const promo = React.useMemo(
    () => analyzePromoEligibility(lines, total),
    [lines, total]
  )

  const handleClearCart = React.useCallback(() => {
    for (const line of lines) {
      removeItem(line.variant.id)
    }
  }, [lines, removeItem])

  const triggerLabel =
    ready && count > 0
      ? `Open shopping cart, ${count} ${count === 1 ? "item" : "items"}`
      : "Open shopping cart"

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
              "relative h-9 gap-2 rounded-full border border-emerald-900/10 bg-white px-3 text-slate-800 shadow-xs hover:border-[#047857]/30 hover:bg-[#F6FBF8] hover:text-[#047857]",
              className
            )}
          />
        }
      >
        <ShoppingBag className="size-4 text-[#047857]" aria-hidden="true" />
        <span className="hidden text-xs font-semibold sm:inline">Cart</span>
        <span
          className={cn(
            "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] leading-none font-bold tabular-nums transition-colors",
            ready && count > 0
              ? "bg-[#047857] text-white"
              : "bg-emerald-950/10 text-slate-600"
          )}
        >
          {ready ? count : "–"}
        </span>
      </SheetTrigger>

      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 border-l border-emerald-900/10 bg-white p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-emerald-900/10 bg-[#F6FBF8] px-5 py-4 pr-12">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-[#047857] text-white">
                <ShoppingBag className="size-4" aria-hidden="true" />
              </div>
              <div>
                <SheetTitle className="text-base font-semibold text-slate-900">
                  Your Trail Cart
                </SheetTitle>
                <SheetDescription className="text-xs text-slate-600">
                  {!ready
                    ? "Loading your saved gear..."
                    : count === 0
                      ? "Your bag is currently empty"
                      : `${count} ${count === 1 ? "item" : "items"} ready for checkout`}
                </SheetDescription>
              </div>
            </div>
            {ready && lines.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handleClearCart}
                className="text-xs font-medium text-slate-500 hover:bg-red-50 hover:text-red-600"
              >
                Clear
              </Button>
            )}
          </div>
        </SheetHeader>

        {!ready ? (
          <div className="flex flex-1 flex-col gap-4 p-5">
            {[0, 1].map((item) => (
              <div
                key={item}
                className="flex gap-3 rounded-xl border border-emerald-900/10 p-3"
              >
                <Skeleton className="size-20 shrink-0 rounded-lg bg-emerald-950/5" />
                <div className="flex flex-1 flex-col justify-between gap-2">
                  <Skeleton className="h-4 w-3/4 bg-emerald-950/5" />
                  <Skeleton className="h-3 w-1/2 bg-emerald-950/5" />
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-7 w-20 bg-emerald-950/5" />
                    <Skeleton className="h-4 w-16 bg-emerald-950/5" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-4 flex size-16 items-center justify-center rounded-2xl border border-emerald-900/10 bg-[#F6FBF8] text-[#047857]">
              <ShoppingBag className="size-7" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-slate-900">
              Your cart is empty
            </h3>
            <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-slate-600">
              Explore trail bikes, pedals, and parts. Automatic bundle deals
              apply as soon as you add qualifying gear.
            </p>
            <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5">
              <Link
                href="/products"
                onClick={() => setOpen(false)}
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-10 w-full rounded-xl bg-[#047857] text-white hover:bg-[#065F46]"
                )}
              >
                Shop Bikes &amp; Parts
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/promotions"
                onClick={() => setOpen(false)}
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-10 w-full rounded-xl border-emerald-900/15 bg-[#F6FBF8] text-[#047857] hover:bg-emerald-50"
                )}
              >
                <Tag className="size-4" aria-hidden="true" />
                View Active Deals
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Live Promo Banner */}
            <div className="border-b border-emerald-900/10 bg-[#F6FBF8]/70 px-5 py-3">
              {promo.hasActivePromotion ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#047857]/20 bg-emerald-50/80 px-3 py-2.5 text-xs text-emerald-950">
                  <Sparkles
                    className="mt-0.5 size-4 shrink-0 text-[#047857]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[#047857]">
                      {promo.activePromotionName} applied
                    </p>
                    <p className="mt-0.5 text-emerald-900/80">
                      You&apos;re saving{" "}
                      <span className="font-semibold">
                        {formatPrice(promo.activeDiscount)}
                      </span>
                      . Strongest eligible deal is chosen automatically.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 rounded-xl border border-emerald-900/10 bg-white px-3 py-2.5 text-xs text-slate-700">
                  <Tag
                    className="mt-0.5 size-4 shrink-0 text-[#047857]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    {promo.hasBike && !promo.hasTrailGripPedals ? (
                      <p>
                        Add{" "}
                        <span className="font-semibold text-slate-900">
                          TrailGrip Pedals
                        </span>{" "}
                        to save{" "}
                        <span className="font-semibold text-[#047857]">
                          {formatPrice(COMBO_DISCOUNT_AMOUNT)}
                        </span>{" "}
                        automatically.
                      </p>
                    ) : promo.partsQuantity === 1 ? (
                      <p>
                        Add{" "}
                        <span className="font-semibold text-slate-900">
                          1 more eligible bike part
                        </span>{" "}
                        to unlock{" "}
                        <span className="font-semibold text-[#047857]">
                          10% off
                        </span>
                        .
                      </p>
                    ) : (
                      <p>
                        Buy{" "}
                        <span className="font-semibold text-slate-900">
                          2+ bike parts (10% off)
                        </span>{" "}
                        or{" "}
                        <span className="font-semibold text-slate-900">
                          any bike + TrailGrip pedals ({formatPrice(COMBO_DISCOUNT_AMOUNT)} off)
                        </span>
                        .
                      </p>
                    )}
                    <Link
                      href="/promotions"
                      onClick={() => setOpen(false)}
                      className="mt-1 inline-flex items-center gap-1 font-semibold text-[#047857] hover:underline"
                    >
                      See eligible deals
                      <ArrowRight className="size-3" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Line Items */}
            <ScrollArea className="min-h-0 flex-1">
              <ul className="divide-y divide-emerald-900/10 px-5">
                {lines.map((line) => {
                  const imageSrc = line.variant.image || line.product.image
                  const atMaxStock =
                    line.variant.stock > 0 &&
                    line.quantity >= line.variant.stock
                  return (
                    <li key={line.variant.id} className="flex gap-3.5 py-4">
                      <Link
                        href={`/products/${line.product.slug}`}
                        onClick={() => setOpen(false)}
                        className="shrink-0"
                      >
                        <ProductThumbnail
                          src={imageSrc}
                          alt={line.product.name}
                          isBike={isBikeProduct(line.product)}
                          className="size-20"
                        />
                      </Link>

                      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium tracking-wide text-[#047857] uppercase">
                              {formatProductType(line.product.type)}
                            </p>
                            <Link
                              href={`/products/${line.product.slug}`}
                              onClick={() => setOpen(false)}
                              className="line-clamp-2 text-sm font-semibold text-slate-900 hover:text-[#047857]"
                            >
                              {line.product.name}
                            </Link>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              {line.variant.size && (
                                <Badge
                                  variant="secondary"
                                  className="h-5 rounded-md bg-[#F6FBF8] px-1.5 text-[11px] font-medium text-slate-700 ring-1 ring-emerald-900/10"
                                >
                                  Size {line.variant.size}
                                </Badge>
                              )}
                              {line.variant.color && (
                                <Badge
                                  variant="secondary"
                                  className="h-5 rounded-md bg-[#F6FBF8] px-1.5 text-[11px] font-medium text-slate-700 ring-1 ring-emerald-900/10"
                                >
                                  {line.variant.color}
                                </Badge>
                              )}
                            </div>
                          </div>

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Remove ${line.product.name} from cart`}
                            onClick={() => removeItem(line.variant.id)}
                            className="shrink-0 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </Button>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="inline-flex items-center rounded-lg border border-emerald-900/15 bg-[#F6FBF8] p-0.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Decrease quantity of ${line.product.name}`}
                              disabled={line.quantity <= 1}
                              onClick={() =>
                                setQuantity(
                                  line.variant.id,
                                  Math.max(1, line.quantity - 1)
                                )
                              }
                              className="size-6 rounded-md text-slate-700 hover:bg-white hover:text-[#047857]"
                            >
                              <Minus className="size-3" aria-hidden="true" />
                            </Button>
                            <span
                              className="min-w-7 text-center text-xs font-semibold text-slate-900 tabular-nums"
                              aria-live="polite"
                            >
                              {line.quantity}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Increase quantity of ${line.product.name}`}
                              disabled={atMaxStock}
                              onClick={() =>
                                setQuantity(line.variant.id, line.quantity + 1)
                              }
                              className="size-6 rounded-md text-slate-700 hover:bg-white hover:text-[#047857]"
                            >
                              <Plus className="size-3" aria-hidden="true" />
                            </Button>
                          </div>

                          <div className="text-right">
                            <p className="text-sm font-bold text-slate-900 tabular-nums">
                              {formatPrice(line.lineTotal)}
                            </p>
                            {line.quantity > 1 && (
                              <p className="text-[11px] text-slate-500 tabular-nums">
                                {formatPrice(line.variant.price)} each
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </ScrollArea>

            {/* Footer Summary & CTAs */}
            <SheetFooter className="border-t border-emerald-900/10 bg-[#F6FBF8] px-5 py-4">
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {formatPrice(total.subtotal)}
                  </span>
                </div>

                {total.discount > 0 && (
                  <div className="flex items-center justify-between text-[#047857]">
                    <span className="truncate pr-2 font-medium">
                      {total.promotion || "Auto Promotion"}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">
                      -{formatPrice(total.discount)}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between text-slate-600">
                  <span>Shipping</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {total.shipping === 0
                      ? "Free"
                      : formatPrice(total.shipping)}
                  </span>
                </div>

                <Separator className="my-2 bg-emerald-900/10" />

                <div className="flex items-center justify-between text-base font-bold text-slate-900">
                  <span>Estimated Total</span>
                  <span className="text-[#047857] tabular-nums">
                    {formatPrice(total.grandTotal)}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex flex-col gap-2">
                <Link
                  href="/checkout"
                  onClick={() => setOpen(false)}
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "h-11 w-full rounded-xl bg-[#047857] text-sm font-semibold text-white shadow-sm hover:bg-[#065F46]"
                  )}
                >
                  Proceed to Checkout
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/cart"
                    onClick={() => setOpen(false)}
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "h-9 w-full rounded-xl border-emerald-900/15 bg-white text-xs font-semibold text-slate-800 hover:bg-emerald-50 hover:text-[#047857]"
                    )}
                  >
                    View Full Cart
                  </Link>
                  <Link
                    href="/products"
                    onClick={() => setOpen(false)}
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "h-9 w-full rounded-xl border-emerald-900/15 bg-white text-xs font-semibold text-slate-800 hover:bg-emerald-50 hover:text-[#047857]"
                    )}
                  >
                    Keep Shopping
                  </Link>
                </div>
              </div>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
