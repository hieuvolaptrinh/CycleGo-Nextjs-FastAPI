"use client";

import { Check, Clock3, FileQuestion, RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { formatPrice } from "@/lib/storefront/catalog";
import { useShop, type Order } from "@/lib/storefront/store";
import { AddressDetails, CheckoutGate, CheckoutMessage, OrderItems, deliveryOptions } from "./checkout-ui";
import styles from "./checkout.module.css";

export function CheckoutResult({ code }: { code: string }) {
  const { ready, state, selectPendingOrder } = useShop();
  const order = state.orders.find((candidate) => candidate.code === code);

  return (
    <CheckoutGate ready={ready} signedIn={Boolean(state.profile)}>
      {order ? <Receipt key={order.code} order={order} selectPendingOrder={selectPendingOrder} /> : (
        <CheckoutMessage icon={<FileQuestion aria-hidden="true" />} title="Order not found" description="This order is unavailable in your current demo session.">
          <Link href="/products" className={styles.primary}>Browse products</Link>
        </CheckoutMessage>
      )}
    </CheckoutGate>
  );
}

function Receipt({ order, selectPendingOrder }: { order: Order; selectPendingOrder: ReturnType<typeof useShop>["selectPendingOrder"] }) {
  const router = useRouter();
  const headingId = useId();
  const [retrying, startTransition] = useTransition();
  const [error, setError] = useState("");
  const failed = order.status === "failed";
  const Icon = order.paid ? Check : failed ? X : Clock3;
  const title = order.paid ? "Order confirmed" : failed ? "Payment declined" : "Payment pending";
  const description = order.paid
    ? "Your mock payment succeeded. No money was charged."
    : failed ? "The mock payment failed. Your order is saved so you can try again."
    : "Finish the mock payment to confirm this order.";
  const delivery = deliveryOptions[order.delivery];
  const orderDate = new Date(order.date);

  function retry() {
    if (retrying) return;
    setError("");
    if (selectPendingOrder(order.code) === false) {
      setError("We couldn’t reopen this payment. Try again.");
      return;
    }
    startTransition(() => router.push("/checkout/payment"));
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <section aria-labelledby={`${headingId}-status`} className={`${styles.card} overflow-hidden`}>
        <div className={`flex flex-wrap items-center justify-between gap-5 p-5 sm:p-7 ${failed ? "bg-red-50" : styles.tint}`}>
          <div className="flex items-start gap-4">
            <span className={`grid size-11 shrink-0 place-items-center rounded-xl bg-white ${failed ? styles.error : styles.heading}`}>
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id={`${headingId}-status`} className={`text-2xl font-semibold tracking-tight ${failed ? styles.error : styles.heading}`}>{title}</h2>
              <p className={`${styles.muted} mt-1 max-w-md text-sm leading-6`}>{description}</p>
              {error && <p className={`${styles.error} mt-2 text-sm`} role="alert">{error}</p>}
            </div>
          </div>
          {order.paid ? <div className="flex flex-wrap gap-2">
            <Link href={`/account/orders/${order.code}`} className={styles.primary}>View order</Link>
            <Link href="/products" className={styles.secondary}>Continue shopping</Link>
          </div> : (
            <button type="button" className={styles.primary} disabled={retrying} onClick={retry}>
              <RotateCcw className="size-4" aria-hidden="true" />
              {retrying ? "Opening payment…" : failed ? "Retry payment" : "Continue to payment"}
            </button>
          )}
        </div>
        <dl className="grid gap-4 p-5 text-sm sm:grid-cols-3 sm:p-7">
          <div className="min-w-0"><dt className={styles.muted}>Order number</dt><dd className="mt-1 break-words font-mono font-semibold">{order.code}</dd></div>
          {!Number.isNaN(orderDate.getTime()) && (
            <div><dt className={styles.muted}>Placed on</dt><dd className="mt-1 font-semibold"><time dateTime={order.date}>{orderDate.toLocaleDateString("en-GB", { dateStyle: "medium" })}</time></dd></div>
          )}
          <div><dt className={styles.muted}>{order.paid ? "Simulated amount paid" : "Order total"}</dt><dd className={`${styles.heading} mt-1 font-semibold tabular-nums`}>{formatPrice(order.total.grandTotal)}</dd></div>
        </dl>
      </section>

      <div className="grid gap-5 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section aria-labelledby={`${headingId}-items`} className={`${styles.card} p-5 sm:p-6`}>
          <h2 id={`${headingId}-items`} className={`${styles.heading} text-xl font-semibold tracking-tight`}>Order items</h2>
          <div className="mt-2"><OrderItems order={order} /></div>
        </section>
        <section aria-labelledby={`${headingId}-delivery`} className={`${styles.card} p-5 sm:p-6`}>
          <h2 id={`${headingId}-delivery`} className={`${styles.heading} text-xl font-semibold tracking-tight`}>Delivery details</h2>
          <div className="mt-3 break-words"><AddressDetails address={order.address} /></div>
          <div className="mt-4 border-t border-zinc-100 pt-3 text-sm">
            <p className="font-semibold">{delivery.label}</p>
            <p className={`${styles.muted} mt-1`}>{delivery.days}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
