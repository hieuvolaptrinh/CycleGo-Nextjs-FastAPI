"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  Wrench,
} from "lucide-react"
import { cn } from "cn"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { formatPrice, products } from "@/lib/storefront/catalog"
import { useShop } from "@/lib/storefront/store"

import { ProductThumbnail } from "./product-thumbnail"
import {
  analyzePromoEligibility,
  COMBO_DISCOUNT_AMOUNT,
  formatProductType,
  getProductStartingPrice,
  isBikeProduct,
  PARTS_DISCOUNT_PERCENT,
} from "./promo-helpers"

export function CartSection() {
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

  const featuredPicks = React.useMemo(() => {
    if (!Array.isArray(products)) return []
    return products.slice(0, 4)
  }, [])

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F6FBF8] pb-24 lg:pb-14">
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        {/* Breadcrumb & Header */}
        <nav
          aria-label="Breadcrumb"
          className="mb-4 flex items-center gap-2 text-xs font-medium text-slate-500"
        >
          <Link href="/" className="transition-colors hover:text-[#047857]">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-slate-900">Shopping Cart</span>
        </nav>

        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                Shopping Cart
              </h1>
              {ready && (
                <Badge className="rounded-full bg-[#047857]/10 px-2.5 py-0.5 text-xs font-semibold text-[#047857]">
                  {count} {count === 1 ? "item" : "items"}
                </Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Review your bikes and parts. Eligible promotions apply
              automatically—no code needed.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/products"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-9 rounded-xl border-emerald-900/15 bg-white text-slate-700 hover:bg-emerald-50 hover:text-[#047857]"
              )}
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Continue Shopping
            </Link>
            {ready && lines.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClearCart}
                className="h-9 rounded-xl border-red-200 bg-white text-red-600 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                Clear Cart
              </Button>
            )}
          </div>
        </div>

        {/* Loading State */}
        {!ready ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              {[0, 1, 2].map((index) => (
                <Card
                  key={index}
                  className="rounded-2xl border border-emerald-900/10 bg-white shadow-xs ring-0"
                >
                  <CardContent className="flex flex-col gap-4 py-1 sm:flex-row">
                    <Skeleton className="h-28 w-full rounded-xl bg-emerald-950/5 sm:size-28 sm:shrink-0" />
                    <div className="flex flex-1 flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <Skeleton className="h-3.5 w-20 bg-emerald-950/5" />
                        <Skeleton className="h-5 w-2/3 bg-emerald-950/5" />
                        <Skeleton className="h-4 w-1/3 bg-emerald-950/5" />
                      </div>
                      <div className="flex items-center justify-between">
                        <Skeleton className="h-9 w-28 bg-emerald-950/5" />
                        <Skeleton className="h-6 w-24 bg-emerald-950/5" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            <div className="lg:col-span-4">
              <Card className="rounded-2xl border border-emerald-900/10 bg-white shadow-xs ring-0">
                <CardHeader>
                  <Skeleton className="h-5 w-36 bg-emerald-950/5" />
                </CardHeader>
                <CardContent className="space-y-3">
                  <Skeleton className="h-4 w-full bg-emerald-950/5" />
                  <Skeleton className="h-4 w-full bg-emerald-950/5" />
                  <Skeleton className="h-4 w-2/3 bg-emerald-950/5" />
                  <Skeleton className="mt-4 h-11 w-full rounded-xl bg-emerald-950/5" />
                </CardContent>
              </Card>
            </div>
          </div>
        ) : lines.length === 0 ? (
          /* Empty Cart State */
          <div className="space-y-8">
            <Card className="rounded-3xl border border-emerald-900/10 bg-white py-12 text-center shadow-xs ring-0 sm:py-16">
              <CardContent className="mx-auto flex max-w-md flex-col items-center">
                <div className="mb-5 flex size-20 items-center justify-center rounded-3xl border border-emerald-900/10 bg-[#F6FBF8] text-[#047857]">
                  <ShoppingBag className="size-9" aria-hidden="true" />
                </div>
                <h2 className="text-xl font-bold text-slate-950 sm:text-2xl">
                  Your cart is ready for the trail
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  You haven&apos;t added any bikes or gear yet. Mix 2+ eligible
                  bike parts for 10% off, or pair any bike with TrailGrip Pedals
                  to save {formatPrice(COMBO_DISCOUNT_AMOUNT)}.
                </p>
                <div className="mt-7 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
                  <Link
                    href="/products"
                    className={cn(
                      buttonVariants({ size: "lg" }),
                      "h-11 rounded-xl bg-[#047857] px-6 text-sm font-semibold text-white hover:bg-[#065F46]"
                    )}
                  >
                    Browse Bikes &amp; Parts
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/promotions"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "lg" }),
                      "h-11 rounded-xl border-emerald-900/15 bg-[#F6FBF8] px-6 text-sm font-semibold text-[#047857] hover:bg-emerald-50"
                    )}
                  >
                    <Tag className="size-4" aria-hidden="true" />
                    Explore Promotions
                  </Link>
                </div>
              </CardContent>
            </Card>

            {featuredPicks.length > 0 && (
              <section aria-labelledby="empty-cart-picks-heading">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div>
                    <h2
                      id="empty-cart-picks-heading"
                      className="text-lg font-bold text-slate-950"
                    >
                      Popular Trail Picks
                    </h2>
                    <p className="text-xs text-slate-600">
                      Start building your cart with rider favorites
                    </p>
                  </div>
                  <Link
                    href="/products"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#047857] hover:underline"
                  >
                    View all
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {featuredPicks.map((product) => {
                    const startingPrice = getProductStartingPrice(product)
                    return (
                      <Link
                        key={product.slug}
                        href={`/products/${product.slug}`}
                        className="group flex flex-col overflow-hidden rounded-2xl border border-emerald-900/10 bg-white transition-all hover:-translate-y-0.5 hover:border-[#047857]/30 hover:shadow-md"
                      >
                        <ProductThumbnail
                          src={product.image}
                          alt={product.name}
                          isBike={isBikeProduct(product)}
                          className="aspect-[4/3] w-full rounded-none border-0 border-b border-emerald-900/10"
                          imgClassName="group-hover:scale-105"
                        />
                        <div className="flex flex-1 flex-col justify-between gap-2 p-4">
                          <div>
                            <span className="text-[11px] font-semibold tracking-wide text-[#047857] uppercase">
                              {formatProductType(product.type)}
                            </span>
                            <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold text-slate-900 group-hover:text-[#047857]">
                              {product.name}
                            </h3>
                          </div>
                          <div className="flex items-center justify-between pt-1">
                            {startingPrice !== null ? (
                              <span className="text-sm font-bold text-slate-950 tabular-nums">
                                {formatPrice(startingPrice)}
                              </span>
                            ) : (
                              <span className="text-xs font-medium text-slate-500">
                                View options
                              </span>
                            )}
                            <span className="text-xs font-semibold text-[#047857]">
                              Details →
                            </span>
                          </div>
                        </div>
                      </Link>
                    )
                  })}
                </div>
              </section>
            )}
          </div>
        ) : (
          /* Populated Cart: 2-Column Desktop / Stacked Phone */
          <div className="grid items-start gap-6 lg:grid-cols-12">
            {/* Left Column: Cart Lines + Promo Explanation */}
            <div className="space-y-5 lg:col-span-8">
              {/* Active Promo Highlight Alert */}
              {promo.hasActivePromotion ? (
                <Alert className="rounded-2xl border-[#047857]/25 bg-emerald-50/90 px-4 py-3.5 text-emerald-950">
                  <CheckCircle2
                    className="size-5 text-[#047857]"
                    aria-hidden="true"
                  />
                  <AlertTitle className="font-semibold text-[#047857]">
                    {promo.activePromotionName} unlocked — you save{" "}
                    {formatPrice(promo.activeDiscount)}
                  </AlertTitle>
                  <AlertDescription className="text-xs text-emerald-900/80 sm:text-sm">
                    {promo.bothQualified
                      ? "Your cart qualifies for both promotions. CycleGo automatically applied the stronger discount."
                      : "Applied automatically to your order total—no promo code required."}
                  </AlertDescription>
                </Alert>
              ) : (
                <Alert className="rounded-2xl border-emerald-900/15 bg-white px-4 py-3.5 text-slate-800 shadow-xs">
                  <Sparkles
                    className="size-5 text-[#047857]"
                    aria-hidden="true"
                  />
                  <AlertTitle className="font-semibold text-slate-950">
                    Unlock automatic trail savings
                  </AlertTitle>
                  <AlertDescription className="text-xs text-slate-600 sm:text-sm">
                    {promo.hasBike && !promo.hasTrailGripPedals ? (
                      <>
                        You already have a bike in your cart. Add{" "}
                        <span className="font-semibold text-slate-900">
                          TrailGrip Pedals
                        </span>{" "}
                        to save{" "}
                        <span className="font-semibold text-[#047857]">
                          {formatPrice(COMBO_DISCOUNT_AMOUNT)}
                        </span>{" "}
                        automatically.{" "}
                      </>
                    ) : promo.partsQuantity === 1 ? (
                      <>
                        Add{" "}
                        <span className="font-semibold text-slate-900">
                          1 more eligible bike part
                        </span>{" "}
                        to unlock{" "}
                        <span className="font-semibold text-[#047857]">
                          {PARTS_DISCOUNT_PERCENT}% off
                        </span>{" "}
                        automatically.{" "}
                      </>
                    ) : (
                      <>
                        Buy 2+ eligible bike parts for{" "}
                        <span className="font-semibold text-[#047857]">
                          {PARTS_DISCOUNT_PERCENT}% off
                        </span>
                        , or pair any bike with TrailGrip Pedals for{" "}
                        <span className="font-semibold text-[#047857]">
                          {formatPrice(COMBO_DISCOUNT_AMOUNT)} off
                        </span>
                        .{" "}
                      </>
                    )}
                    <Link
                      href="/promotions"
                      className="font-semibold text-[#047857] underline underline-offset-4 hover:text-[#065F46]"
                    >
                      View eligible items
                    </Link>
                  </AlertDescription>
                </Alert>
              )}

              {/* Cart Items List */}
              <Card className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-white py-0 shadow-xs ring-0">
                <CardHeader className="border-b border-emerald-900/10 bg-[#F6FBF8]/60 px-5 py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-sm font-semibold text-slate-900">
                      Cart Items ({count})
                    </CardTitle>
                    <span className="hidden text-xs font-medium text-slate-500 sm:inline">
                      Prices in VND · Stock verified at checkout
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="p-0">
                  <ul className="divide-y divide-emerald-900/10">
                    {lines.map((line) => {
                      const imageSrc = line.variant.image || line.product.image
                      const atMaxStock =
                        line.variant.stock > 0 &&
                        line.quantity >= line.variant.stock
                      const lowStock =
                        line.variant.stock > 0 && line.variant.stock <= 5

                      return (
                        <li
                          key={line.variant.id}
                          className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5"
                        >
                          <div className="flex gap-4 sm:contents">
                            <Link
                              href={`/products/${line.product.slug}`}
                              className="shrink-0"
                            >
                              <ProductThumbnail
                                src={imageSrc}
                                alt={line.product.name}
                                isBike={isBikeProduct(line.product)}
                                className="size-24 sm:size-28"
                                imgClassName="hover:scale-105"
                              />
                            </Link>

                            <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <span className="text-[11px] font-semibold tracking-wide text-[#047857] uppercase">
                                    {formatProductType(line.product.type)}
                                  </span>
                                  <h2 className="mt-0.5 text-base font-semibold text-slate-950">
                                    <Link
                                      href={`/products/${line.product.slug}`}
                                      className="hover:text-[#047857] hover:underline"
                                    >
                                      {line.product.name}
                                    </Link>
                                  </h2>

                                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                    {line.variant.size && (
                                      <Badge
                                        variant="secondary"
                                        className="rounded-md bg-[#F6FBF8] px-2 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-emerald-900/10"
                                      >
                                        Size: {line.variant.size}
                                      </Badge>
                                    )}
                                    {line.variant.color && (
                                      <Badge
                                        variant="secondary"
                                        className="rounded-md bg-[#F6FBF8] px-2 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-emerald-900/10"
                                      >
                                        Color: {line.variant.color}
                                      </Badge>
                                    )}
                                    {lowStock ? (
                                      <Badge className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
                                        Only {line.variant.stock} left
                                      </Badge>
                                    ) : (
                                      <span className="text-xs font-medium text-[#047857]">
                                        In stock
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Remove ${line.product.name} from cart`}
                                  onClick={() => removeItem(line.variant.id)}
                                  className="shrink-0 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="size-4" aria-hidden="true" />
                                </Button>
                              </div>

                              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 pt-1">
                                <div className="flex items-center gap-2.5">
                                  <div className="inline-flex items-center rounded-xl border border-emerald-900/15 bg-[#F6FBF8] p-1">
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
                                      className="size-7 rounded-lg text-slate-700 hover:bg-white hover:text-[#047857]"
                                    >
                                      <Minus
                                        className="size-3.5"
                                        aria-hidden="true"
                                      />
                                    </Button>
                                    <span
                                      className="min-w-8 text-center text-sm font-semibold text-slate-950 tabular-nums"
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
                                        setQuantity(
                                          line.variant.id,
                                          line.quantity + 1
                                        )
                                      }
                                      className="size-7 rounded-lg text-slate-700 hover:bg-white hover:text-[#047857]"
                                    >
                                      <Plus
                                        className="size-3.5"
                                        aria-hidden="true"
                                      />
                                    </Button>
                                  </div>
                                  {atMaxStock && (
                                    <span className="text-xs text-slate-500">
                                      Max stock reached
                                    </span>
                                  )}
                                </div>

                                <div className="text-right">
                                  <p className="text-base font-bold text-slate-950 tabular-nums">
                                    {formatPrice(line.lineTotal)}
                                  </p>
                                  <p className="text-xs text-slate-500 tabular-nums">
                                    {formatPrice(line.variant.price)} ×{" "}
                                    {line.quantity}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </CardContent>
              </Card>

              {/* Promotion Eligibility & Explanation Card */}
              <Card className="rounded-2xl border border-emerald-900/10 bg-white shadow-xs ring-0">
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-950">
                        <Tag
                          className="size-4 text-[#047857]"
                          aria-hidden="true"
                        />
                        Automatic Promotion Eligibility
                      </CardTitle>
                      <CardDescription className="mt-0.5 text-xs text-slate-600">
                        CycleGo checks both offers and applies whichever gives
                        you the larger discount.
                      </CardDescription>
                    </div>
                    <Link
                      href="/promotions"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#047857] hover:underline"
                    >
                      All deal rules
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </CardHeader>

                <CardContent className="grid gap-3 sm:grid-cols-2">
                  {/* Offer 1: 2+ Bike Parts */}
                  <div
                    className={cn(
                      "rounded-xl border p-3.5 transition-colors",
                      promo.partsDealQualified
                        ? "border-[#047857]/30 bg-emerald-50/70"
                        : "border-emerald-900/10 bg-[#F6FBF8]/70"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        2+ Bike Parts · {PARTS_DISCOUNT_PERCENT}% Off
                      </span>
                      <Badge
                        className={cn(
                          "rounded-full text-[11px]",
                          promo.partsDealQualified
                            ? "bg-[#047857] text-white"
                            : "bg-white text-slate-600 ring-1 ring-emerald-900/10"
                        )}
                      >
                        {promo.partsDealQualified
                          ? "Qualified"
                          : `${promo.partsQuantity}/2 parts`}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {promo.partsDealQualified
                        ? "Eligible! Your bike parts qualify for 10% savings."
                        : `Add ${promo.partsRemaining} more eligible bike ${
                            promo.partsRemaining === 1 ? "part" : "parts"
                          } to qualify for 10% off.`}
                    </p>
                  </div>

                  {/* Offer 2: Bike + TrailGrip Pedals */}
                  <div
                    className={cn(
                      "rounded-xl border p-3.5 transition-colors",
                      promo.comboDealQualified
                        ? "border-[#047857]/30 bg-emerald-50/70"
                        : "border-emerald-900/10 bg-[#F6FBF8]/70"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        Bike + TrailGrip Pedals ·{" "}
                        {formatPrice(COMBO_DISCOUNT_AMOUNT)} Off
                      </span>
                      <Badge
                        className={cn(
                          "rounded-full text-[11px]",
                          promo.comboDealQualified
                            ? "bg-[#047857] text-white"
                            : "bg-white text-slate-600 ring-1 ring-emerald-900/10"
                        )}
                      >
                        {promo.comboDealQualified ? "Qualified" : "Combo"}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {promo.comboDealQualified
                        ? `Eligible! Your bike + TrailGrip combo saves ${formatPrice(COMBO_DISCOUNT_AMOUNT)}.`
                        : promo.hasBike
                          ? "Bike added—pair with TrailGrip Pedals to save ₫200,000."
                          : promo.hasTrailGripPedals
                            ? "TrailGrip Pedals added—pair with any bike to save ₫200,000."
                            : "Add any bike together with TrailGrip Pedals to unlock ₫200,000 off."}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right Column: Sticky Order Summary */}
            <aside className="space-y-4 lg:sticky lg:top-24 lg:col-span-4">
              <Card className="rounded-2xl border border-emerald-900/10 bg-white shadow-sm ring-0">
                <CardHeader className="border-b border-emerald-900/10 pb-4">
                  <CardTitle className="text-base font-bold text-slate-950">
                    Order Summary
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-600">
                    Final shipping &amp; pickup options confirmed at checkout
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-3 pt-4 text-sm">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>
                      Subtotal ({count} {count === 1 ? "item" : "items"})
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatPrice(total.subtotal)}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-slate-600">Promotion</span>
                      {total.promotion && (
                        <p className="truncate text-xs font-medium text-[#047857]">
                          {total.promotion}
                        </p>
                      )}
                    </div>
                    <span
                      className={cn(
                        "shrink-0 font-semibold tabular-nums",
                        total.discount > 0 ? "text-[#047857]" : "text-slate-500"
                      )}
                    >
                      {total.discount > 0
                        ? `-${formatPrice(total.discount)}`
                        : formatPrice(0)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-600">
                    <span>Shipping</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {total.shipping === 0
                        ? "Free"
                        : formatPrice(total.shipping)}
                    </span>
                  </div>

                  <Separator className="my-2 bg-emerald-900/10" />

                  <div className="flex items-baseline justify-between">
                    <span className="text-base font-bold text-slate-950">
                      Estimated Total
                    </span>
                    <span className="text-xl font-bold text-[#047857] tabular-nums">
                      {formatPrice(total.grandTotal)}
                    </span>
                  </div>

                  {total.discount > 0 && (
                    <p className="rounded-xl bg-[#F6FBF8] px-3 py-2 text-xs font-medium text-[#047857] ring-1 ring-emerald-900/10">
                      You&apos;re saving {formatPrice(total.discount)} with
                      CycleGo automatic deals.
                    </p>
                  )}

                  <div className="space-y-2.5 pt-2">
                    <Link
                      href="/checkout"
                      className={cn(
                        buttonVariants({ size: "lg" }),
                        "h-11 w-full rounded-xl bg-[#047857] text-sm font-semibold text-white shadow-sm hover:bg-[#065F46]"
                      )}
                    >
                      Proceed to Checkout
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/promotions"
                      className={cn(
                        buttonVariants({ variant: "outline", size: "lg" }),
                        "h-10 w-full rounded-xl border-emerald-900/15 bg-[#F6FBF8] text-xs font-semibold text-[#047857] hover:bg-emerald-50"
                      )}
                    >
                      <Tag className="size-3.5" aria-hidden="true" />
                      Explore Promotions
                    </Link>
                  </div>
                </CardContent>
              </Card>

              {/* Storefront Assurances */}
              <Card className="rounded-2xl border border-emerald-900/10 bg-white/90 py-4 shadow-xs ring-0">
                <CardContent className="space-y-3 text-xs text-slate-600">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck
                      className="mt-0.5 size-4 shrink-0 text-[#047857]"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-semibold text-slate-900">
                        Strongest Deal Guarantee
                      </p>
                      <p>
                        Best qualifying offer applies automatically at checkout.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Wrench
                      className="mt-0.5 size-4 shrink-0 text-[#047857]"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-semibold text-slate-900">
                        Pre-Ride Safety Check
                      </p>
                      <p>
                        Every CycleGo bike is tuned and inspected before
                        dispatch.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Truck
                      className="mt-0.5 size-4 shrink-0 text-[#047857]"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-semibold text-slate-900">
                        Fast Delivery &amp; Store Pickup
                      </p>
                      <p>Choose home delivery or local trailhead pickup.</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </aside>
          </div>
        )}
      </div>

      {/* Mobile Sticky Checkout Bar */}
      {ready && lines.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-emerald-900/15 bg-white/95 px-4 py-3 shadow-lg backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500">
                Estimated Total
                {total.discount > 0 && (
                  <span className="ml-1 font-semibold text-[#047857]">
                    (Saved {formatPrice(total.discount)})
                  </span>
                )}
              </p>
              <p className="text-base font-bold text-slate-950 tabular-nums">
                {formatPrice(total.grandTotal)}
              </p>
            </div>
            <Link
              href="/checkout"
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-11 shrink-0 rounded-xl bg-[#047857] px-5 text-sm font-semibold text-white hover:bg-[#065F46]"
              )}
            >
              Checkout
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
