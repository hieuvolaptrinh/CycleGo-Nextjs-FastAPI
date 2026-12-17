"use client";

import { ArrowRight, Check, CreditCard } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatPrice } from "@/lib/storefront/catalog";
import { useShop, type Order } from "@/lib/storefront/store";
import { CheckoutGate, CheckoutMessage, OrderItems, receiptPath } from "./checkout-ui";
import styles from "./checkout.module.css";

export function CheckoutPayment() {
  const { ready, state, payOrder } = useShop();
  const order = state.orders.find(({ code }) => code === state.pendingOrderCode);

  return (
    <CheckoutGate ready={ready} signedIn={Boolean(state.profile)}>
      {!order ? (
        <CheckoutMessage icon={<CreditCard aria-hidden="true" />} title="No order awaiting payment" description="Review your cart and shipping details to start a payment.">
          <Link href="/checkout" className={styles.primary}>Back to checkout</Link>
        </CheckoutMessage>
      ) : order.paid ? (
        <CheckoutMessage icon={<Check aria-hidden="true" />} title="Payment complete" description="You can review the order details on your receipt.">
          <Link href={receiptPath(order.code)} className={styles.primary}>View receipt</Link>
        </CheckoutMessage>
      ) : <PaymentForm key={order.code} order={order} payOrder={payOrder} />}
    </CheckoutGate>
  );
}

function PaymentForm({ order, payOrder }: { order: Order; payOrder: ReturnType<typeof useShop>["payOrder"] }) {
  const router = useRouter();
  const [submitting, startTransition] = useTransition();
  const [error, setError] = useState("");

  function simulatePayment(success: boolean) {
    if (submitting) return;
    setError("");
    if (!payOrder(order.code, success)) {
      setError("We couldn’t update your payment. Try again.");
      return;
    }
    startTransition(() => router.replace(receiptPath(order.code)));
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-5 md:grid-cols-2">
      <section aria-labelledby="payment-order-heading" className={`${styles.card} p-5 sm:p-6`}>
        <h2 id="payment-order-heading" className={`${styles.heading} text-xl font-semibold tracking-tight`}>Order summary</h2>
        <p className={`${styles.muted} mt-1 break-words font-mono text-sm`}>{order.code}</p>
        <div className="mt-3"><OrderItems order={order} /></div>
        <div className="mt-1 flex items-center justify-between gap-3 border-t border-zinc-100 pt-4 text-sm font-semibold">
          <span>Amount due</span><strong className={`${styles.heading} text-xl tabular-nums`}>{formatPrice(order.total.grandTotal)}</strong>
        </div>
      </section>

      <section aria-labelledby="mock-payment-heading" className={`${styles.card} overflow-hidden`}>
        <div className={`${styles.tint} flex items-center gap-3 px-5 py-4 sm:px-6`}>
          <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-white"><CreditCard className="size-5" aria-hidden="true" /></div>
          <div>
            <h2 id="mock-payment-heading" className="text-lg font-semibold">Mock card payment</h2>
            <p className="text-xs">Stripe-style simulation</p>
          </div>
        </div>
        <div className="px-5 py-5 sm:px-6">
          <p className={`${styles.muted} text-sm leading-6`}>Choose an approved or declined test payment. This demo skips card entry and uses simulated charges.</p>
          {error && <p className={`${styles.error} mt-3 text-sm`} role="alert">{error}</p>}
          <div className="mt-5 grid gap-2.5">
            <button type="button" className={styles.primary} disabled={submitting} onClick={() => simulatePayment(true)}>
              Simulate successful payment <ArrowRight className="size-4" aria-hidden="true" />
            </button>
            <button type="button" className={styles.secondary} disabled={submitting} onClick={() => simulatePayment(false)}>
              Simulate failed payment
            </button>
          </div>
          {submitting && <p role="status" className={`${styles.muted} mt-3 text-sm`}>Opening receipt…</p>}
        </div>
      </section>
    </div>
  );
}
