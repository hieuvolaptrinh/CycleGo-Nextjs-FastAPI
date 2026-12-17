"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, CircleAlert, CreditCard, Package, Printer, ReceiptText } from "lucide-react";
import { formatPrice } from "@/lib/storefront/catalog";
import { useShop, type Order } from "@/lib/storefront/store";
import { primaryAction, secondaryAction, textAction } from "../auth/form-ui";
import { AddressDetails } from "./addresses";
import styles from "./invoice.module.css";

const panelClass = "rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-7";
const statuses = {
  pending: { title: "Awaiting payment", color: "bg-amber-50 text-amber-900", step: 0 },
  failed: { title: "Payment failed", color: "bg-red-50 text-red-800", step: 0 },
  confirmed: { title: "Confirmed", color: "bg-emerald-50 text-emerald-900", step: 1 },
  shipped: { title: "Shipped", color: "bg-emerald-50 text-emerald-900", step: 2 },
  delivered: { title: "Delivered", color: "bg-emerald-50 text-emerald-900", step: 3 },
} satisfies Record<Order["status"], { title: string; color: string; step: number }>;

const steps = ["Payment", "Confirmed", "Shipped", "Delivered"];
const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

function orderHref(code: string) {
  return `/account/orders/${encodeURIComponent(code)}`;
}

function OrderDate({ date }: { date: Order["date"] }) {
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? <span>{date}</span> : <time dateTime={parsed.toISOString()}>{dateFormat.format(parsed)}</time>;
}

function Status({ status }: { status: Order["status"] }) {
  const { title, color } = statuses[status];
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${color}`}>{title}</span>;
}

export function OrderHistory() {
  const { state } = useShop();
  const orders = [...state.orders].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <section className={panelClass}>
      <h2 className="text-2xl font-semibold tracking-tight text-emerald-950">Order history</h2>
      <p className="mt-2 text-sm leading-6 text-zinc-600">View your purchases, delivery progress, and invoices.</p>

      {orders.length ? (
        <ul className="mt-6 divide-y divide-zinc-100 rounded-2xl border border-zinc-200">
          {orders.map((order) => {
            const itemCount = order.lines.reduce((count, line) => count + line.quantity, 0);
            return (
              <li key={order.code}>
                <Link href={orderHref(order.code)} className="group grid min-w-0 gap-3 rounded-2xl p-4 hover:bg-emerald-50/50 focus-visible:outline-2 focus-visible:outline-emerald-700 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold break-all text-zinc-900">{order.code}</span>
                      <Status status={order.status} />
                    </div>
                    <p className="mt-1.5 text-sm text-zinc-600">
                      <OrderDate date={order.date} /> <span aria-hidden="true">·</span> {itemCount} {itemCount === 1 ? "item" : "items"}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-sm sm:justify-end">
                    <span className="font-semibold tabular-nums text-zinc-900">{formatPrice(order.total.grandTotal)}</span>
                    <span className="flex items-center gap-1 font-semibold text-emerald-800 group-hover:underline">
                      View order <ArrowRight aria-hidden="true" className="size-4" />
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-6 rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/50 p-6 text-center sm:p-8">
          <Package aria-hidden="true" className="mx-auto mb-3 size-7 text-emerald-800" />
          <h3 className="text-lg font-semibold text-emerald-950">No orders yet</h3>
          <p className="mt-2 text-sm leading-6 text-zinc-600">Once you place an order, you can follow its progress here.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link href="/products" className={primaryAction}>Browse products</Link>
            <Link href="/cart" className={secondaryAction}>View cart</Link>
          </div>
        </div>
      )}
    </section>
  );
}

export function OrderDetail({ code, invoice = false }: { code: string; invoice?: boolean }) {
  const { state, selectPendingOrder } = useShop();
  const router = useRouter();
  const order = state.orders.find((entry) => entry.code === code);

  if (!order) {
    return (
      <section className={panelClass}>
        <h2 className="text-2xl font-semibold text-emerald-950">Order unavailable</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-600">This order could not be found in your order history.</p>
        <BackLink href="/account/orders" label="Back to orders" />
      </section>
    );
  }

  if (invoice) return <Invoice order={order} />;

  const canPay = !order.paid && (order.status === "pending" || order.status === "failed");

  return (
    <div className="space-y-5">
      <section className={panelClass}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <BackLink href="/account/orders" label="Back to orders" />
            <h2 className="mt-4 text-2xl font-semibold tracking-tight break-all text-emerald-950">Order {order.code}</h2>
            <p className="mt-2 text-sm text-zinc-600">Placed <OrderDate date={order.date} /></p>
          </div>
          <Status status={order.status} />
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {order.paid && (
            <Link className={secondaryAction} href={`${orderHref(order.code)}/invoice`}>
              <ReceiptText aria-hidden="true" className="size-4" /> View invoice
            </Link>
          )}
          {canPay && (
            <button className={primaryAction} type="button" onClick={() => {
              if (selectPendingOrder(order.code)) router.push("/checkout/payment");
            }}>
              <CreditCard aria-hidden="true" className="size-4" /> {order.status === "failed" ? "Retry payment" : "Continue to payment"}
            </button>
          )}
        </div>
      </section>

      <Tracking order={order} />

      <section className={panelClass}>
        <h3 className="text-lg font-semibold text-emerald-950">Items ordered</h3>
        <ul className="mt-3 divide-y divide-zinc-100">
          {order.lines.map((line) => (
            <li key={line.variantId} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
              <div className="relative row-span-2 grid size-14 place-items-center overflow-hidden rounded-xl bg-zinc-100 text-zinc-500 sm:row-span-1">
                {line.image ? (
                  <Image src={line.image} alt="" fill sizes="56px" unoptimized className="object-cover" />
                ) : <Package aria-hidden="true" className="size-5" />}
              </div>
              <div className="min-w-0">
                <Link className="rounded-sm text-sm font-semibold break-words text-zinc-900 hover:text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-700" href={`/products/${encodeURIComponent(line.slug)}`}>
                  {line.name}
                </Link>
                <p className="mt-1 text-xs leading-5 text-zinc-600">{[line.size, line.color, `Qty ${line.quantity}`].filter(Boolean).join(" · ")}</p>
              </div>
              <p className="text-sm font-semibold tabular-nums text-zinc-900">{formatPrice(line.unitPrice * line.quantity)}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-5 sm:grid-cols-2">
        <section className={panelClass}>
          <h3 className="mb-3 text-lg font-semibold text-emerald-950">Delivery address</h3>
          <AddressDetails address={order.address} />
          <p className="mt-4 text-sm font-medium text-emerald-900">{order.delivery === "express" ? "Express delivery" : "Standard delivery"}</p>
        </section>
        <section className={panelClass}>
          <h3 className="mb-3 text-lg font-semibold text-emerald-950">Payment summary</h3>
          <Totals totals={order.total} />
          <p className="mt-3 text-sm font-medium text-zinc-700">Payment {order.paid ? "received" : "outstanding"}</p>
        </section>
      </div>
    </div>
  );
}

function BackLink({ href, label }: { href: string; label: string }) {
  return <Link className={textAction} href={href}><ArrowLeft aria-hidden="true" className="size-4" /> {label}</Link>;
}

function Tracking({ order }: { order: Order }) {
  const { step } = statuses[order.status];
  return (
    <section className={panelClass}>
      <h3 className="text-lg font-semibold text-emerald-950">Track your order</h3>
      <ol className="mt-5 grid gap-3 sm:grid-cols-4">
        {steps.map((label, index) => {
          const complete = index < step || (index === 0 && order.paid);
          const current = index === step;
          return (
            <li key={label} aria-current={current ? "step" : undefined} className={`flex items-center gap-2 rounded-xl border p-2.5 text-sm font-medium ${complete || current ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-zinc-200 text-zinc-600"}`}>
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white text-xs">
                {complete ? <Check aria-hidden="true" className="size-4" /> : index + 1}
              </span>
              <span>{label}{complete && <span className="sr-only">, completed</span>}</span>
            </li>
          );
        })}
      </ol>
      {order.status === "failed" && (
        <p className="mt-4 flex items-center gap-2 text-sm text-red-800">
          <CircleAlert aria-hidden="true" className="size-4 shrink-0" /> Payment failed. Retry payment to move your order forward.
        </p>
      )}
    </section>
  );
}

function Totals({ totals }: { totals: Order["total"] }) {
  return (
    <dl className="space-y-2 text-sm tabular-nums text-zinc-700">
      <div className="flex justify-between gap-3"><dt>Subtotal</dt><dd className="text-right">{formatPrice(totals.subtotal)}</dd></div>
      {totals.discount > 0 && <div className="flex justify-between gap-3 text-emerald-800"><dt>{totals.promotion || "Discount"}</dt><dd className="text-right">−{formatPrice(totals.discount)}</dd></div>}
      <div className="flex justify-between gap-3"><dt>Shipping</dt><dd className="text-right">{formatPrice(totals.shipping)}</dd></div>
      <div className="flex justify-between gap-3 border-t border-zinc-200 pt-2 font-semibold text-zinc-900"><dt>Total</dt><dd className="text-right">{formatPrice(totals.grandTotal)}</dd></div>
    </dl>
  );
}

function Invoice({ order }: { order: Order }) {
  if (!order.paid) {
    return (
      <section className={panelClass}>
        <h2 className="text-2xl font-semibold text-emerald-950">Invoice unavailable</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-600">The invoice will be available after payment.</p>
        <BackLink href={orderHref(order.code)} label="Back to order" />
      </section>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <BackLink href={orderHref(order.code)} label="Back to order" />
        <button className={primaryAction} type="button" onClick={() => window.print()}>
          <Printer aria-hidden="true" className="size-4" /> Print invoice
        </button>
      </div>
      <article className={`${panelClass} ${styles.invoice} print:rounded-none print:border-0 print:p-0 print:shadow-none`}>
        <div className="flex flex-wrap items-start justify-between gap-5 border-b border-zinc-200 pb-6">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-emerald-800">CycleGo</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-emerald-950">Invoice</h2>
            <p className="mt-2 text-sm break-all text-zinc-700">Order {order.code}</p>
          </div>
          <div className="text-sm sm:text-right">
            <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900">Paid</span>
            <p className="mt-2 text-zinc-700">Order date <OrderDate date={order.date} /></p>
          </div>
        </div>

        <section className="my-6">
          <h3 className="mb-2 text-sm font-semibold text-zinc-900">Ship to</h3>
          <AddressDetails address={order.address} />
        </section>

        <table className="w-full border-collapse text-left text-sm tabular-nums">
          <thead className="border-y border-zinc-200 text-xs text-zinc-700">
            <tr><th scope="col" className="py-3 pr-2">Item</th><th scope="col" className="px-1 py-3 text-right">Qty</th><th scope="col" className="px-1 py-3 text-right">Unit price</th><th scope="col" className="py-3 pl-1 text-right">Amount</th></tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {order.lines.map((line) => (
              <tr key={line.variantId} className="align-top">
                <td className="py-3 pr-2 font-medium break-words">{line.name}{(line.size || line.color) && <div className="mt-1 text-xs font-normal text-zinc-600">{[line.size, line.color].filter(Boolean).join(" · ")}</div>}</td>
                <td className="px-1 py-3 text-right">{line.quantity}</td>
                <td className="px-1 py-3 text-right">{formatPrice(line.unitPrice)}</td>
                <td className="py-3 pl-1 text-right">{formatPrice(line.unitPrice * line.quantity)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="ml-auto mt-4 max-w-72 border-t border-zinc-200 pt-4 print:break-inside-avoid">
          <Totals totals={order.total} />
        </div>
      </article>
    </div>
  );
}
