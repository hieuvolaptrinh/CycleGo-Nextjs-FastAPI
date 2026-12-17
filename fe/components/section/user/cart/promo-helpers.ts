export interface StorefrontVariant {
  id: string
  size: string
  color: string
  price: number
  stock: number
  image?: string
}

export interface StorefrontProduct {
  slug: string
  name: string
  image: string
  type: string
  variants?: ReadonlyArray<StorefrontVariant>
  price?: number
}

export interface StorefrontCartLine {
  product: StorefrontProduct
  variant: StorefrontVariant
  quantity: number
  lineTotal: number
}

export interface StorefrontCartTotal {
  subtotal: number
  discount: number
  shipping: number
  grandTotal: number
  promotion: string | null
}

export const COMBO_DISCOUNT_AMOUNT = 200_000
export const PARTS_DISCOUNT_PERCENT = 10
export const PARTS_MIN_QUANTITY = 2

export function isBikeProduct(product: Pick<StorefrontProduct, "type" | "name">): boolean {
  return /\b(bike|bikes|bicycle|mtb|gravel|road|trail\s*bike)\b/i.test(product.type)
}

export function isTrailGripPedals(
  product: Pick<StorefrontProduct, "slug" | "name" | "type">
): boolean {
  if (/trail\s*grip/i.test(product.name) || /trail-?grip/i.test(product.slug)) {
    return true
  }
  return !isBikeProduct(product) && /\bpedals?\b/i.test(product.name)
}

export function isEligibleBikePart(
  product: Pick<StorefrontProduct, "slug" | "name" | "type">
): boolean {
  if (isBikeProduct(product)) {
    return false
  }
  return (
    /\b(part|parts|component|components|pedal|pedals|drivetrain|brake|wheel|tire|tyre|saddle|handlebar|fork|chain|cassette)\b/i.test(
      product.type
    ) ||
    /\b(pedal|pedals|brake|chain|saddle|grip|grips|stem|bar|rotor|tire|tyre|derailleur|cassette)\b/i.test(
      product.name
    )
  )
}

export function formatProductType(type: string): string {
  if (!type) return "Gear"
  return type
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

export function getProductStartingPrice(product: StorefrontProduct): number | null {
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    const prices = product.variants
      .map((variant) => variant.price)
      .filter((price) => typeof price === "number" && Number.isFinite(price))
    if (prices.length > 0) {
      return Math.min(...prices)
    }
  }
  if (typeof product.price === "number" && Number.isFinite(product.price)) {
    return product.price
  }
  return null
}

export interface PromoEligibilitySummary {
  partsQuantity: number
  partsRemaining: number
  hasBike: boolean
  hasTrailGripPedals: boolean
  partsDealQualified: boolean
  comboDealQualified: boolean
  bothQualified: boolean
  hasActivePromotion: boolean
  activePromotionName: string | null
  activeDiscount: number
  estimatedPartsSavings: number
  estimatedComboSavings: number
}

export function analyzePromoEligibility(
  lines: ReadonlyArray<StorefrontCartLine>,
  total: StorefrontCartTotal
): PromoEligibilitySummary {
  let partsQuantity = 0
  let partsSubtotal = 0
  let hasBike = false
  let hasTrailGrip = false

  for (const line of lines) {
    if (isBikeProduct(line.product)) {
      hasBike = true
    }
    if (isTrailGripPedals(line.product)) {
      hasTrailGrip = true
    }
    if (isEligibleBikePart(line.product)) {
      partsQuantity += line.quantity
      partsSubtotal += line.lineTotal
    }
  }

  const partsDealQualified = partsQuantity >= PARTS_MIN_QUANTITY
  const comboDealQualified = hasBike && hasTrailGrip
  const estimatedPartsSavings = partsDealQualified
    ? Math.round((partsSubtotal * PARTS_DISCOUNT_PERCENT) / 100)
    : 0
  const estimatedComboSavings = comboDealQualified ? COMBO_DISCOUNT_AMOUNT : 0

  return {
    partsQuantity,
    partsRemaining: Math.max(0, PARTS_MIN_QUANTITY - partsQuantity),
    hasBike,
    hasTrailGripPedals: hasTrailGrip,
    partsDealQualified,
    comboDealQualified,
    bothQualified: partsDealQualified && comboDealQualified,
    hasActivePromotion: Boolean(total.promotion) && total.discount > 0,
    activePromotionName: total.promotion,
    activeDiscount: total.discount,
    estimatedPartsSavings,
    estimatedComboSavings,
  }
}
