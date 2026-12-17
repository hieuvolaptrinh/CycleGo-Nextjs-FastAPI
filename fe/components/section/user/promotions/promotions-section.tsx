"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  Percent,
  ShoppingBag,
  Sparkles,
  Tag,
  Wrench,
} from "lucide-react"
import { cn } from "cn"

import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatPrice, products } from "@/lib/storefront/catalog"
import { useShop } from "@/lib/storefront/store"

import { ProductThumbnail } from "../cart/product-thumbnail"
import {
  analyzePromoEligibility,
  COMBO_DISCOUNT_AMOUNT,
  formatProductType,
  getProductStartingPrice,
  isBikeProduct,
  isEligibleBikePart,
  isTrailGripPedals,
  PARTS_DISCOUNT_PERCENT,
  PARTS_MIN_QUANTITY,
  type StorefrontProduct,
} from "../cart/promo-helpers"

function getProductDealLabel(product: StorefrontProduct): string {
  if (isTrailGripPedals(product)) {
    return "Combo Pedals · 10% Parts"
  }
  if (isBikeProduct(product)) {
    return "Bike + Pedals Combo"
  }
  if (isEligibleBikePart(product)) {
    return "2+ Parts · 10% Off"
  }
  return "Trail Gear"
}

interface DealProductGridProps {
  items: ReadonlyArray<StorefrontProduct>
  emptyMessage: string
}

function DealProductGrid({ items, emptyMessage }: DealProductGridProps) {
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-emerald-900/15 bg-white px-6 py-10 text-center">
        <p className="text-sm font-medium text-slate-700">{emptyMessage}</p>
        <Link
          href="/products"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "mt-4 rounded-xl border-emerald-900/15 text-[#047857] hover:bg-[#F6FBF8]"
          )}
        >
          Browse Full Catalog
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((product) => {
        const startingPrice = getProductStartingPrice(product)
        const variantCount = Array.isArray(product.variants)
          ? product.variants.length
          : 0

        return (
          <Link
            key={product.slug}
            href={`/products/${product.slug}`}
            className="group flex flex-col overflow-hidden rounded-2xl border border-emerald-900/10 bg-white transition-all hover:-translate-y-0.5 hover:border-[#047857]/30 hover:shadow-md"
          >
            <div className="relative">
              <ProductThumbnail
                src={product.image}
                alt={product.name}
                isBike={isBikeProduct(product)}
                className="aspect-[4/3] w-full rounded-none border-0 border-b border-emerald-900/10"
                imgClassName="group-hover:scale-105"
              />
              <Badge className="absolute top-3 left-3 rounded-full bg-[#047857] px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-xs">
                {getProductDealLabel(product)}
              </Badge>
            </div>

            <div className="flex flex-1 flex-col justify-between gap-3 p-4">
              <div>
                <span className="text-[11px] font-semibold tracking-wide text-[#047857] uppercase">
                  {formatProductType(product.type)}
                </span>
                <h3 className="mt-0.5 line-clamp-2 text-sm font-bold text-slate-950 group-hover:text-[#047857]">
                  {product.name}
                </h3>
                {variantCount > 0 && (
                  <p className="mt-1 text-xs text-slate-500">
                    {variantCount}{" "}
                    {variantCount === 1 ? "option" : "options"} available
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-emerald-900/10 pt-3">
                <div>
                  {startingPrice !== null ? (
                    <>
                      <p className="text-[10px] font-medium tracking-wide text-slate-500 uppercase">
                        From
                      </p>
                      <p className="text-sm font-bold text-slate-950 tabular-nums">
                        {formatPrice(startingPrice)}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs font-semibold text-slate-600">
                      See pricing
                    </p>
                  )}
                </div>

                <span className="inline-flex items-center gap-1 rounded-lg bg-[#F6FBF8] px-2.5 py-1.5 text-xs font-semibold text-[#047857] ring-1 ring-emerald-900/10 transition-colors group-hover:bg-[#047857] group-hover:text-white">
                  Shop
                  <ArrowRight className="size-3" aria-hidden="true" />
                </span>
              </div>
            </div>
          </Link>
        )
      })}
    </div>
  )
}

export function PromotionsSection() {
  const { ready, lines, total, count } = useShop()

  const promo = React.useMemo(
    () => analyzePromoEligibility(lines, total),
    [lines, total]
  )

  const catalogList = React.useMemo<ReadonlyArray<StorefrontProduct>>(
    () => (Array.isArray(products) ? products : []),
    []
  )

  const eligibleParts = React.useMemo(
    () => catalogList.filter((item) => isEligibleBikePart(item)),
    [catalogList]
  )

  const comboProducts = React.useMemo(
    () =>
      catalogList.filter(
        (item) => isBikeProduct(item) || isTrailGripPedals(item)
      ),
    [catalogList]
  )

  const allDealProducts = React.useMemo(() => {
    const seen = new Set<string>()
    const combined: StorefrontProduct[] = []
    for (const item of [...comboProducts, ...eligibleParts]) {
      if (!seen.has(item.slug)) {
        seen.add(item.slug)
        combined.push(item)
      }
    }
    return combined.length > 0 ? combined : catalogList
  }, [comboProducts, eligibleParts, catalogList])

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F6FBF8] pb-16">
      {/* Hero Banner */}
      <section className="border-b border-emerald-900/10 bg-white">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
          <nav
            aria-label="Breadcrumb"
            className="mb-4 flex items-center gap-2 text-xs font-medium text-slate-500"
          >
            <Link href="/" className="transition-colors hover:text-[#047857]">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-slate-900">Promotions</span>
          </nav>

          <div className="grid items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <Badge className="mb-3 rounded-full bg-[#047857]/10 px-3 py-1 text-xs font-semibold text-[#047857]">
                <Sparkles className="size-3.5" aria-hidden="true" />
                Automatic Trail Savings · No Promo Code Needed
              </Badge>
              <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                Trail Deals &amp; Bundle Promotions
              </h1>
              <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
                Upgrade your ride and save automatically at checkout. Mix any{" "}
                <span className="font-semibold text-slate-900">
                  2+ eligible bike parts for {PARTS_DISCOUNT_PERCENT}% off
                </span>{" "}
                or bundle{" "}
                <span className="font-semibold text-slate-900">
                  any bike with TrailGrip Pedals for{" "}
                  {formatPrice(COMBO_DISCOUNT_AMOUNT)} off
                </span>
                . When your cart qualifies for both, the strongest discount
                applies automatically.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link
                  href="/products"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "h-11 rounded-xl bg-[#047857] px-5 text-sm font-semibold text-white hover:bg-[#065F46]"
                  )}
                >
                  Shop Eligible Gear
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/cart"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "h-11 rounded-xl border-emerald-900/15 bg-[#F6FBF8] px-5 text-sm font-semibold text-[#047857] hover:bg-emerald-50"
                  )}
                >
                  <ShoppingBag className="size-4" aria-hidden="true" />
                  View Cart{ready && count > 0 ? ` (${count})` : ""}
                </Link>
              </div>
            </div>

            {/* Live Cart Deal Status Card */}
            <div className="lg:col-span-4">
              <Card className="rounded-2xl border border-[#047857]/20 bg-[#F6FBF8] shadow-xs ring-0">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-sm font-bold text-slate-950">
                      Your Cart Deal Status
                    </CardTitle>
                    <Badge
                      className={cn(
                        "rounded-full text-[11px]",
                        promo.hasActivePromotion
                          ? "bg-[#047857] text-white"
                          : "bg-white text-slate-700 ring-1 ring-emerald-900/10"
                      )}
                    >
                      {!ready
                        ? "Checking..."
                        : promo.hasActivePromotion
                          ? "Deal Active"
                          : `${count} in cart`}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-xs text-slate-700">
                  {!ready ? (
                    <p>Checking your current cart for automatic offers...</p>
                  ) : promo.hasActivePromotion ? (
                    <>
                      <p className="text-sm font-semibold text-[#047857]">
                        {promo.activePromotionName}
                      </p>
                      <p>
                        Saving{" "}
                        <span className="font-bold text-slate-950 tabular-nums">
                          {formatPrice(promo.activeDiscount)}
                        </span>{" "}
                        on your current order of{" "}
                        <span className="font-semibold tabular-nums">
                          {formatPrice(total.grandTotal)}
                        </span>
                        .
                      </p>
                    </>
                  ) : count === 0 ? (
                    <p>
                      Your cart is empty. Add eligible parts or a bike +
                      TrailGrip Pedals combo to see instant savings.
                    </p>
                  ) : (
                    <p>
                      {promo.hasBike && !promo.hasTrailGripPedals
                        ? `You have a bike in your cart—add TrailGrip Pedals to unlock ${formatPrice(COMBO_DISCOUNT_AMOUNT)} off.`
                        : promo.partsQuantity === 1
                          ? "You have 1 bike part in your cart—add 1 more to unlock 10% off."
                          : "Add qualifying parts or a bike + TrailGrip Pedals combo to unlock automatic savings."}
                    </p>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <Link
                      href="/cart"
                      className={cn(
                        buttonVariants({ size: "sm" }),
                        "h-9 flex-1 rounded-xl bg-[#047857] text-xs font-semibold text-white hover:bg-[#065F46]"
                      )}
                    >
                      Open Cart
                    </Link>
                    {ready && count > 0 && (
                      <Link
                        href="/checkout"
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                          "h-9 flex-1 rounded-xl border-emerald-900/15 bg-white text-xs font-semibold text-slate-800 hover:bg-emerald-50 hover:text-[#047857]"
                        )}
                      >
                        Checkout
                      </Link>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-7xl space-y-10 px-4 pt-8 sm:px-6 lg:px-8">
        {/* Two Active Offer Cards */}
        <section aria-labelledby="active-offers-heading">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2
                id="active-offers-heading"
                className="text-xl font-bold text-slate-950"
              >
                Active Automatic Promotions
              </h2>
              <p className="text-sm text-slate-600">
                Two simple ways to save—calculated live in your cart
              </p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {/* Deal 1: Buy 2+ Eligible Bike Parts Save 10% */}
            <Card className="flex flex-col justify-between rounded-3xl border border-emerald-900/10 bg-white shadow-xs ring-0">
              <div>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex size-12 items-center justify-center rounded-2xl bg-[#F6FBF8] text-[#047857] ring-1 ring-emerald-900/10">
                      <Percent className="size-6" aria-hidden="true" />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge className="rounded-full bg-[#047857] px-2.5 py-0.5 text-xs font-semibold text-white">
                        SAVE {PARTS_DISCOUNT_PERCENT}%
                      </Badge>
                      {ready && promo.partsDealQualified && (
                        <Badge className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-[#047857]">
                          <CheckCircle2
                            className="size-3.5"
                            aria-hidden="true"
                          />
                          Qualified
                        </Badge>
                      )}
                    </div>
                  </div>
                  <CardTitle className="mt-3 text-xl font-bold text-slate-950">
                    Buy {PARTS_MIN_QUANTITY}+ Eligible Bike Parts, Save{" "}
                    {PARTS_DISCOUNT_PERCENT}%
                  </CardTitle>
                  <CardDescription className="text-sm leading-relaxed text-slate-600">
                    Refresh your drivetrain, cockpit, or pedals. Add any 2 or
                    more eligible bike parts to your cart and enjoy{" "}
                    {PARTS_DISCOUNT_PERCENT}% off automatically.
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-2.5 text-sm text-slate-700">
                  <div className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-[#047857]"
                      aria-hidden="true"
                    />
                    <span>
                      Mix &amp; match across eligible bike parts or buy 2 of the
                      same part.
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-[#047857]"
                      aria-hidden="true"
                    />
                    <span>
                      Discount triggers automatically as soon as eligible part
                      quantity reaches 2+.
                    </span>
                  </div>
                </CardContent>
              </div>

              <CardFooter className="mt-4 flex flex-wrap items-center justify-between gap-3 border-emerald-900/10 bg-[#F6FBF8]/70">
                <span className="text-xs font-semibold text-slate-600">
                  {ready
                    ? promo.partsDealQualified
                      ? `${promo.partsQuantity} eligible parts in your cart`
                      : `Cart progress: ${promo.partsQuantity}/${PARTS_MIN_QUANTITY} parts`
                    : "Auto-applied in cart"}
                </span>
                <Link
                  href="/products"
                  className={cn(
                    buttonVariants({ size: "sm" }),
                    "rounded-xl bg-[#047857] text-xs font-semibold text-white hover:bg-[#065F46]"
                  )}
                >
                  Shop Bike Parts
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </CardFooter>
            </Card>

            {/* Deal 2: Any Bike + TrailGrip Pedals Combo Save ₫200,000 */}
            <Card className="flex flex-col justify-between rounded-3xl border border-emerald-900/10 bg-white shadow-xs ring-0">
              <div>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex size-12 items-center justify-center rounded-2xl bg-[#F6FBF8] text-[#047857] ring-1 ring-emerald-900/10">
                      <Bike className="size-6" aria-hidden="true" />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge className="rounded-full bg-[#047857] px-2.5 py-0.5 text-xs font-semibold text-white">
                        SAVE {formatPrice(COMBO_DISCOUNT_AMOUNT)}
                      </Badge>
                      {ready && promo.comboDealQualified && (
                        <Badge className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-[#047857]">
                          <CheckCircle2
                            className="size-3.5"
                            aria-hidden="true"
                          />
                          Qualified
                        </Badge>
                      )}
                    </div>
                  </div>
                  <CardTitle className="mt-3 text-xl font-bold text-slate-950">
                    Any Bike + TrailGrip Pedals Combo
                  </CardTitle>
                  <CardDescription className="text-sm leading-relaxed text-slate-600">
                    Hit the trail ready to roll. Pair any CycleGo bike with
                    TrailGrip Pedals in the same order and take{" "}
                    {formatPrice(COMBO_DISCOUNT_AMOUNT)} off instantly.
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-2.5 text-sm text-slate-700">
                  <div className="flex items-start gap-2">
                    <CheckCircle2
                      className={cn(
                        "mt-0.5 size-4 shrink-0",
                        ready && promo.hasBike
                          ? "text-[#047857]"
                          : "text-slate-400"
                      )}
                      aria-hidden="true"
                    />
                    <span>
                      Step 1: Add any CycleGo bike{" "}
                      {ready && promo.hasBike && (
                        <strong className="text-[#047857]">(In cart)</strong>
                      )}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2
                      className={cn(
                        "mt-0.5 size-4 shrink-0",
                        ready && promo.hasTrailGripPedals
                          ? "text-[#047857]"
                          : "text-slate-400"
                      )}
                      aria-hidden="true"
                    />
                    <span>
                      Step 2: Add TrailGrip Pedals{" "}
                      {ready && promo.hasTrailGripPedals && (
                        <strong className="text-[#047857]">(In cart)</strong>
                      )}
                    </span>
                  </div>
                </CardContent>
              </div>

              <CardFooter className="mt-4 flex flex-wrap items-center justify-between gap-3 border-emerald-900/10 bg-[#F6FBF8]/70">
                <span className="text-xs font-semibold text-slate-600">
                  {ready
                    ? promo.comboDealQualified
                      ? "Combo unlocked in your cart"
                      : promo.hasBike
                        ? "Add TrailGrip Pedals to complete combo"
                        : promo.hasTrailGripPedals
                          ? "Add any bike to complete combo"
                          : "Pair any bike + TrailGrip Pedals"
                    : "Auto-applied in cart"}
                </span>
                <Link
                  href="/products"
                  className={cn(
                    buttonVariants({ size: "sm" }),
                    "rounded-xl bg-[#047857] text-xs font-semibold text-white hover:bg-[#065F46]"
                  )}
                >
                  Build Combo
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </CardFooter>
            </Card>
          </div>

          {/* Strongest Applies Callout */}
          <div className="mt-5 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#047857]/20 bg-emerald-950 px-5 py-4 text-white sm:flex-row sm:items-center sm:px-6">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#047857] text-white">
                <Tag className="size-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white sm:text-base">
                  Strongest Discount Applies Automatically
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-emerald-100/85 sm:text-sm">
                  Promotions do not stack. If your cart qualifies for both the
                  10% bike parts discount and the{" "}
                  {formatPrice(COMBO_DISCOUNT_AMOUNT)} bike + TrailGrip combo,
                  CycleGo automatically applies whichever saves you more.
                </p>
              </div>
            </div>
            <Link
              href="/cart"
              className={cn(
                buttonVariants({ variant: "secondary", size: "sm" }),
                "h-9 shrink-0 rounded-xl bg-white px-4 text-xs font-semibold text-[#047857] hover:bg-emerald-50"
              )}
            >
              Check My Cart
            </Link>
          </div>
        </section>

        {/* Eligible Products Browser */}
        <section aria-labelledby="eligible-products-heading">
          <Tabs defaultValue="all" className="gap-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2
                  id="eligible-products-heading"
                  className="text-xl font-bold text-slate-950"
                >
                  Shop Eligible Products
                </h2>
                <p className="text-sm text-slate-600">
                  Pick your size and color on any product page to add to cart
                </p>
              </div>

              <TabsList className="h-10 w-full rounded-xl border border-emerald-900/10 bg-white p-1 sm:w-auto">
                <TabsTrigger
                  value="all"
                  className="rounded-lg px-3 text-xs font-semibold data-active:bg-[#047857] data-active:text-white"
                >
                  All Deals ({allDealProducts.length})
                </TabsTrigger>
                <TabsTrigger
                  value="parts"
                  className="rounded-lg px-3 text-xs font-semibold data-active:bg-[#047857] data-active:text-white"
                >
                  Bike Parts ({eligibleParts.length})
                </TabsTrigger>
                <TabsTrigger
                  value="combo"
                  className="rounded-lg px-3 text-xs font-semibold data-active:bg-[#047857] data-active:text-white"
                >
                  Bikes &amp; Pedals ({comboProducts.length})
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="all">
              <DealProductGrid
                items={allDealProducts}
                emptyMessage="No promotional products are currently listed."
              />
            </TabsContent>

            <TabsContent value="parts">
              <DealProductGrid
                items={eligibleParts}
                emptyMessage="Browse the full catalog to find eligible bike parts for 10% off."
              />
            </TabsContent>

            <TabsContent value="combo">
              <DealProductGrid
                items={comboProducts}
                emptyMessage="Browse the full catalog to pair any bike with TrailGrip Pedals."
              />
            </TabsContent>
          </Tabs>
        </section>

        {/* How Automatic Promotions Work */}
        <section
          aria-labelledby="how-it-works-heading"
          className="rounded-3xl border border-emerald-900/10 bg-white p-6 shadow-xs sm:p-8"
        >
          <h2
            id="how-it-works-heading"
            className="text-lg font-bold text-slate-950 sm:text-xl"
          >
            How CycleGo Promotions Work
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Simple, transparent pricing with zero coupon hunting.
          </p>

          <div className="mt-6 grid gap-5 sm:grid-cols-3">
            <div className="rounded-2xl bg-[#F6FBF8] p-4 ring-1 ring-emerald-900/10">
              <div className="mb-2.5 flex size-8 items-center justify-center rounded-lg bg-[#047857] text-xs font-bold text-white">
                1
              </div>
              <h3 className="text-sm font-bold text-slate-950">
                Add Qualifying Gear
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Add 2+ eligible bike parts or pair any CycleGo bike with
                TrailGrip Pedals to your cart.
              </p>
            </div>

            <div className="rounded-2xl bg-[#F6FBF8] p-4 ring-1 ring-emerald-900/10">
              <div className="mb-2.5 flex size-8 items-center justify-center rounded-lg bg-[#047857] text-xs font-bold text-white">
                2
              </div>
              <h3 className="text-sm font-bold text-slate-950">
                Best Deal Selected
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Your cart compares both active offers and automatically applies
                the single strongest discount.
              </p>
            </div>

            <div className="rounded-2xl bg-[#F6FBF8] p-4 ring-1 ring-emerald-900/10">
              <div className="mb-2.5 flex size-8 items-center justify-center rounded-lg bg-[#047857] text-xs font-bold text-white">
                3
              </div>
              <h3 className="text-sm font-bold text-slate-950">
                Review &amp; Checkout
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                See your exact savings breakdown in your cart drawer or cart
                page before proceeding to checkout.
              </p>
            </div>
          </div>

          <Separator className="my-6 bg-emerald-900/10" />

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5 text-xs text-slate-600">
              <Wrench
                className="mt-0.5 size-4 shrink-0 text-[#047857]"
                aria-hidden="true"
              />
              <p>
                Deals apply automatically to in-stock items in the same order.
                Offers cannot be combined; the highest discount value is
                selected automatically.
              </p>
            </div>
            <Link
              href="/checkout"
              className={cn(
                buttonVariants({ size: "sm" }),
                "h-9 shrink-0 rounded-xl bg-[#047857] px-4 text-xs font-semibold text-white hover:bg-[#065F46]"
              )}
            >
              Go to Checkout
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
