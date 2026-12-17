"use client";

import { UserRound } from "lucide-react";
import { formatPrice } from "@/lib/storefront/catalog";
import { useShop } from "@/lib/storefront/store";
import { AdminEmpty, AdminHeading } from "../layout/admin-heading";

export function AdminCustomers() {
  const { ready, state } = useShop();
  const paid = state.orders.filter(({ paid }) => paid);
  const spend = paid.reduce((sum, order) => sum + order.total.grandTotal, 0);
  const profile = state.profile;

  return (
    <>
      <AdminHeading title="Customers" description="Review the active demo customer profile and purchase history." />
      <div className="rounded-2xl border border-emerald-950/10 bg-white">
        {profile ? (
          <div className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="flex min-w-0 items-center gap-3"><span className="rounded-full bg-emerald-50 p-3 text-emerald-900"><UserRound size={20} aria-hidden /></span><div className="min-w-0"><p className="font-semibold">{profile.name}</p><p className="break-all text-sm text-zinc-600">{profile.email}</p></div></div>
            <dl className="flex flex-wrap gap-5 text-sm">
              <div><dt className="text-zinc-600">Paid orders</dt><dd className="mt-1 font-semibold">{paid.length}</dd></div>
              <div><dt className="text-zinc-600">Demo spend</dt><dd className="mt-1 font-semibold">{formatPrice(spend)}</dd></div>
              <div><dt className="text-zinc-600">Tier</dt><dd className="mt-1 font-semibold">{spend >= 20000000 ? "VIP" : "Standard"}</dd></div>
            </dl>
          </div>
        ) : <AdminEmpty>{ready ? "Sign into the storefront demo to see a customer here." : "Loading customer…"}</AdminEmpty>}
      </div>
    </>
  );
}
