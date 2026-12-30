"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ShoppingCart } from "lucide-react";
import { QuantityStepper } from "@/components/storefront/quantity-stepper";
import { useAddToCart } from "./use-add-to-cart";

export function BuyActions({ variantId, availableQuantity }: { variantId: number; availableQuantity: number }) {
  const router = useRouter();
  const { add, pending, error } = useAddToCart();
  const [quantity, setQuantity] = useState(1);
  const soldOut = availableQuantity <= 0;
  // Stock can drop while the page is open.
  const amount = Math.max(1, Math.min(quantity, availableQuantity));

  return (
    <div>
      {!soldOut && (
        <div className="mb-3 flex items-center justify-between gap-4">
          <span className="text-[13px] font-semibold text-navy-900">Số lượng</span>
          <QuantityStepper value={amount} onChange={setQuantity} max={availableQuantity} disabled={pending}
            className="sm:[&_button]:size-9 sm:[&_output]:w-9 sm:[&_output]:text-sm sm:[&>div]:h-9" />
        </div>
      )}
      <div className="flex gap-2.5">
        <button type="button" disabled={soldOut || pending}
          onClick={async () => { if (await add(variantId, amount)) router.push("/checkout"); }}
          className="flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[8px] bg-brand-600 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-600">
          {soldOut ? "Hết hàng" : <><ArrowRight aria-hidden="true" className="size-4" /> {pending ? "Đang thêm…" : "Mua ngay"}</>}
        </button>
        <button type="button" aria-label="Thêm vào giỏ" title="Thêm vào giỏ" disabled={soldOut || pending} onClick={() => add(variantId, amount)}
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-[8px] border border-brand-600 text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:border-neutral-200 disabled:text-neutral-400">
          <ShoppingCart aria-hidden="true" className="size-5" />
        </button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-danger-600">{error}</p>}
    </div>
  );
}
