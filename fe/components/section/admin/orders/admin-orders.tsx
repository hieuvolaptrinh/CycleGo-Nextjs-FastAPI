"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatPrice } from "@/lib/storefront/catalog";
import { useShop, type OrderStatus } from "@/lib/storefront/store";
import { AdminEmpty, AdminHeading } from "../layout/admin-heading";

const statusLabel: Record<OrderStatus, string> = {
  pending: "Awaiting payment",
  failed: "Payment failed",
  confirmed: "Confirmed",
  shipped: "Shipped",
  delivered: "Delivered",
};

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

export function AdminOrders() {
  const { state, ready } = useShop();
  const [query, setQuery] = useState("");
  const filter = query.trim().toLowerCase();
  const orders = state.orders.filter((order) => `${order.code} ${order.address.name}`.toLowerCase().includes(filter));
  return (
    <>
      <AdminHeading title="Orders" description="Review payments and update delivery for the demo orders placed in this browser." />
      <div className="overflow-hidden rounded-2xl border border-emerald-950/10 bg-white">
        <div className="max-w-sm p-4"><Input className="h-10" aria-label="Find order" placeholder="Search by order number or customer" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
        {orders.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-y bg-zinc-50 text-zinc-600"><tr><th scope="col" className="px-5 py-3">Order</th><th scope="col" className="p-3">Customer</th><th scope="col" className="p-3">Date</th><th scope="col" className="p-3">Status</th><th scope="col" className="p-3">Total</th></tr></thead>
              <tbody className="divide-y">{orders.map((order) => (
                <tr key={order.code}>
                  <th scope="row" className="px-5 py-3 font-semibold"><Link className="inline-flex items-center gap-1 text-trail hover:underline" href={`/admin/orders/${order.code}`}>{order.code}<ArrowUpRight size={14} aria-hidden /></Link></th>
                  <td className="p-3">{order.address.name}</td>
                  <td className="p-3">{dateFormat.format(new Date(order.date))}</td>
                  <td className="p-3">{statusLabel[order.status]}</td>
                  <td className="p-3 font-medium">{formatPrice(order.total.grandTotal)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <AdminEmpty>{!ready ? "Loading demo orders…" : filter ? "No orders match this search." : "Place a demo order in the storefront to see it here."}</AdminEmpty>}
      </div>
    </>
  );
}

export function AdminOrderDetail({ code }: { code: string }) {
  const { ready, state, advanceOrder } = useShop();
  const order = state.orders.find((entry) => entry.code === code);
  return (
    <>
      <Link href="/admin/orders" className={buttonVariants({ variant: "ghost", className: "-ml-2 mb-4" })}><ArrowLeft size={16} aria-hidden /> All orders</Link>
      <AdminHeading title={code} description={order ? `Placed ${dateFormat.format(new Date(order.date))}` : "Review a demo order."} />
      {!order ? <div className="rounded-2xl border bg-white"><AdminEmpty>{ready ? "This order is not available in this browser." : "Loading demo order…"}</AdminEmpty></div> : (
        <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
          <section className="rounded-2xl border bg-white p-5">
            <h2 className="text-xl font-bold">Items</h2>
            <ul className="mt-3 divide-y">{order.lines.map((line) => <li key={line.variantId} className="flex justify-between gap-3 py-4 text-sm"><div><p className="font-medium">{line.name}</p><p className="text-zinc-600">{[line.size, line.color, "Qty " + line.quantity].filter(Boolean).join(" · ")}</p></div><span className="shrink-0 font-medium">{formatPrice(line.unitPrice * line.quantity)}</span></li>)}</ul>
            <dl className="mt-4 space-y-2 border-t pt-4 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(order.total.subtotal)}</dd></div>
              <div className="flex justify-between"><dt>Discount</dt><dd>−{formatPrice(order.total.discount)}</dd></div>
              <div className="flex justify-between"><dt>Shipping</dt><dd>{formatPrice(order.total.shipping)}</dd></div>
              <div className="flex justify-between font-semibold"><dt>Total</dt><dd>{formatPrice(order.total.grandTotal)}</dd></div>
            </dl>
          </section>
          <section className="self-start rounded-2xl border bg-white p-5">
            <h2 className="text-xl font-bold">Delivery</h2>
            <p className="mt-3 inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900">{statusLabel[order.status]}</p>
            <address className="mt-4 text-sm leading-relaxed text-zinc-600 not-italic">{order.address.name}<br />{order.address.line1}<br />{order.address.city} {order.address.postalCode}<br />{order.address.phone}</address>
            {order.paid && order.status !== "delivered" && <Button className="mt-5" onClick={() => advanceOrder(order.code)}>{order.status === "confirmed" ? "Mark shipped" : "Mark delivered"}</Button>}
          </section>
        </div>
      )}
    </>
  );
}
