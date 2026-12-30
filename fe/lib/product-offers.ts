type VariantPrice = {
  unit_price_minor: number;
  final_price_minor?: number | null;
  discount_minor?: number | null;
  promotion_name?: string | null;
};

// Some catalog deployments return only the base price and no combo list.
export function productOffers<T>(variant: VariantPrice, combos?: T[] | null) {
  // A negative final price is bad promotion data, so show the base price instead.
  const final = variant.final_price_minor;
  const amount = final != null && final >= 0 ? final : variant.unit_price_minor;
  return {
    amount,
    promotion: amount < variant.unit_price_minor && (variant.discount_minor ?? 0) > 0
      ? variant.promotion_name ?? null
      : null,
    combos: combos ?? [],
  };
}
