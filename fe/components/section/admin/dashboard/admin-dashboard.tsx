"use client";

import Link from "next/link";
import { ArrowUpRight, Boxes, CircleDollarSign, Package, ShoppingBag } from "lucide-react";
import { useAdmin } from "../data";
import { AdminHeading } from "../layout/admin-heading";
import { formatPrice } from "@/lib/storefront/catalog";
import { useShop } from "@/lib/storefront/store";

export function AdminDashboard() {
  const { data } = useAdmin();
  const { state } = useShop();
  const paid = state.orders.filter((order) => order.paid);
  const metrics = [
    { label: "Active products", value: data.products.filter(({ enabled }) => enabled).length, href: "/admin/products", icon: Package },
    { label: "Units in inventory", value: data.products.reduce((total, product) => total + product.variants.reduce((sum, variant) => sum + variant.stock, 0), 0), href: "/admin/inventory", icon: Boxes },
    { label: "Orders", value: state.orders.length, href: "/admin/orders", icon: ShoppingBag },
    { label: "Demo sales", value: formatPrice(paid.reduce((sum, order) => sum + order.total.grandTotal, 0)), href: "/admin/orders", icon: CircleDollarSign },
  ];
  return (
    <>
      <AdminHeading title="Store overview" description="Monitor your catalog, inventory and demo orders in one place." />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {metrics.map(({ label, value, href, icon: Icon }) => (
          <Link key={label} href={href} className="group rounded-2xl border border-emerald-950/10 bg-white p-4 hover:border-emerald-600/40 sm:p-5">
            <div className="flex justify-between">
              <span className="rounded-lg bg-emerald-50 p-2 text-emerald-800"><Icon size={18} aria-hidden /></span>
              <ArrowUpRight size={17} aria-hidden className="text-zinc-400 group-hover:text-trail" />
            </div>
            <p className="mt-4 text-xl font-heading font-bold tracking-tight sm:text-3xl">{value}</p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-600 sm:text-sm">{label}</p>
          </Link>
        ))}
      </div>
      <div className="mt-6 grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-emerald-950/10 bg-white p-5">
          <div className="flex justify-between gap-4"><h2 className="text-xl font-bold">Recent orders</h2><Link href="/admin/orders" className="text-sm font-semibold text-trail hover:underline">View all</Link></div>
          {state.orders.length === 0 ? <p className="mt-7 text-sm text-zinc-600">Demo orders will appear here after checkout.</p> : (
            <ul className="mt-4 divide-y">{state.orders.slice(0, 5).map((order) => (
              <li key={order.code} className="flex justify-between gap-4 py-3 text-sm">
                <Link href={`/admin/orders/${order.code}`} className="font-semibold hover:underline">{order.code}</Link>
                <span>{formatPrice(order.total.grandTotal)}</span>
              </li>
            ))}</ul>
          )}
        </section>
        <section className="rounded-2xl border border-emerald-950/10 bg-white p-5">
          <div className="flex justify-between gap-4"><h2 className="text-xl font-bold">Low stock</h2><Link href="/admin/inventory" className="text-sm font-semibold text-trail hover:underline">View inventory</Link></div>
          {(() => {
            const low = data.products.flatMap((product) => product.variants.filter(({ stock }) => stock <= 3).map((variant) => ({ ...variant, name: product.name }))).slice(0, 5);
            return low.length ? <ul className="mt-4 divide-y">{low.map((variant) => <li key={variant.id} className="flex justify-between gap-4 py-3 text-sm"><span>{variant.name} · {variant.label}</span><span className="font-medium text-amber-800">{variant.stock} left</span></li>)}</ul> : <p className="mt-7 text-sm text-zinc-600">All variants have more than three units in stock.</p>;
          })()}
        </section>
      </div>
    </>
  );
}
