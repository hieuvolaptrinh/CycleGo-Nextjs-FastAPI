export type StockConflict = {
  variantId: number;
  requested: number | null;
  available: number | null;
};

export function readStockConflicts(errors: unknown): StockConflict[] {
  if (!Array.isArray(errors)) return [];
  return errors.flatMap((error) => {
    if (!error || typeof error !== "object") return [];
    const { variant_id, requested, available, message } = error;
    if (!Number.isSafeInteger(variant_id) || variant_id <= 0) return [];
    if (message === "variant_unavailable") {
      return [{ variantId: variant_id, requested: null, available: null }];
    }
    if (!Number.isSafeInteger(requested) || requested <= 0 ||
        !Number.isSafeInteger(available) || available < 0) return [];
    return [{ variantId: variant_id, requested, available }];
  });
}
