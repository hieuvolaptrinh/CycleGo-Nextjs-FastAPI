"use client";

import { useEffect, useState } from "react";
import { getCartQuote, type Cart, type CartQuote } from "@/lib/api/cart";
import { ensureAccessToken, isCurrentSession } from "@/lib/auth-session";
import { notAppliedReasonLabel, promotionKindLabel } from "@/lib/promotion-reasons";
import { formatPrice } from "@/lib/storefront/catalog";

type QuoteResult = { key: string; quote: CartQuote | null };

/** Re-prices the cart through POST /cart/quote whenever its lines change. */
export function useCartQuote(cart: Cart) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<QuoteResult | null>(null);
  const key = `${attempt}:${cart.items.map((item) => `${item.id}x${item.quantity}`).join(",")}:${cart.subtotal_minor}`;
  const hasItems = cart.items.length > 0;

  useEffect(() => {
    if (!hasItems) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const token = await ensureAccessToken();
        if (!token) throw new Error("no session");
        const quote = await getCartQuote(token, AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]));
        if (!controller.signal.aborted && isCurrentSession(token)) setResult({ key, quote });
      } catch {
        if (!controller.signal.aborted) setResult({ key, quote: null });
      }
    })();
    return () => controller.abort();
  }, [hasItems, key]);

  const current = result?.key === key ? result : null;
  return {
    quote: current?.quote ?? null,
    loading: hasItems && !current,
    failed: Boolean(current && !current.quote),
    retry: () => setAttempt((value) => value + 1),
  };
}

export function CartPromotionRows({
  quote,
  loading,
  failed,
  onRetry,
}: {
  quote: CartQuote | null;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
}) {
  if (loading) return <p role="status" className="text-caption text-fg-muted">Đang tính ưu đãi…</p>;
  if (failed) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p role="alert" className="text-caption text-danger-600">Chưa tính được ưu đãi.</p>
        <button type="button" className="text-caption font-semibold text-brand-700 underline" onClick={onRetry}>Thử lại</button>
      </div>
    );
  }
  if (!quote) return null;

  return (
    <div className="space-y-3">
      {quote.discounts.length > 0 ? (
        <ul className="space-y-2">
          {quote.discounts.map((discount) => (
            <li key={discount.promotion_id} className="flex justify-between gap-3 text-body-sm text-brand-700">
              <span>
                <span className="block font-medium">{discount.promotion_name}</span>
                <span className="block text-caption text-fg-muted">{promotionKindLabel(discount.promotion_kind)} · đang áp dụng</span>
              </span>
              <span className="tabular-nums">−{formatPrice(discount.amount_minor)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-caption text-fg-muted">Chưa có ưu đãi áp dụng cho giỏ hàng này.</p>
      )}
      {quote.not_applied.length > 0 && (
        <ul className="space-y-1.5 rounded-lg bg-navy-50 px-3 py-2">
          {quote.not_applied.map((item) => (
            <li key={item.promotion_id} className="text-caption leading-5 text-navy-700">
              <span className="font-medium">{item.promotion_name}:</span> {notAppliedReasonLabel(item.reason)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
