"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Bike, Boxes, LayoutDashboard, Package, ShoppingBag, Tags, TicketPercent, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const links = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard },
  { label: "Products", href: "/admin/products", icon: Package },
  { label: "Categories & brands", href: "/admin/categories", icon: Tags },
  { label: "Inventory", href: "/admin/inventory", icon: Boxes },
  { label: "Orders", href: "/admin/orders", icon: ShoppingBag },
  { label: "Customers", href: "/admin/customers", icon: Users },
  { label: "Promotions", href: "/admin/promotions", icon: TicketPercent },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-screen bg-[#f5f8f6] text-zinc-950 lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="flex flex-col border-b border-emerald-950/10 bg-white lg:sticky lg:top-0 lg:h-dvh lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-3 px-5 py-4 lg:px-6 lg:py-6">
          <Link href="/admin" className="inline-flex items-center gap-2 text-xl font-heading font-bold tracking-tight">
            <span className="flex size-9 items-center justify-center rounded-lg bg-trail-ink text-white"><Bike size={19} aria-hidden /></span>
            CycleGo
          </Link>
          <span className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800">Admin</span>
        </div>
        <nav aria-label="Administration" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-4">
          {links.map(({ label, href, icon: Icon }) => {
            const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors", active ? "bg-emerald-50 text-emerald-900" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950")}>
                <Icon size={17} aria-hidden />{label}
              </Link>
            );
          })}
        </nav>
        <Link href="/" className="m-4 mt-auto hidden items-center justify-between rounded-lg border border-zinc-200 px-3 py-3 text-sm font-medium hover:bg-zinc-50 lg:flex">
          View storefront <ArrowUpRight size={16} aria-hidden />
        </Link>
      </aside>
      <div className="min-w-0">
        <header className="flex min-h-16 items-center justify-between gap-3 border-b border-emerald-950/10 bg-white px-5 lg:px-10">
          <p className="text-sm font-semibold text-trail-ink">Store management</p>
          <div className="flex items-center gap-3">
            <Link href="/" aria-label="View storefront" className="rounded-md p-2 hover:bg-zinc-100 lg:hidden"><ArrowUpRight size={18} /></Link>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900">Demo workspace</span>
          </div>
        </header>
        <main className="mx-auto max-w-[1440px] px-5 py-8 lg:px-10 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
