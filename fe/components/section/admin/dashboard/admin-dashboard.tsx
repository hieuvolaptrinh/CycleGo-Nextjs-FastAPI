"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Boxes, Package, ReceiptText, ShoppingBag, Wallet } from "lucide-react";
import { StoreBadge } from "@/components/storefront";
import { formatVnd } from "@/lib/format";
import { useShop } from "@/lib/storefront/store";
import { cn } from "@/lib/utils";
import { useAdmin } from "../data";

const panel = "min-w-0 rounded-lg border border-navy-100 bg-bg";
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600";

function SectionLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={cn("inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md font-medium text-navy-600 hover:text-brand-900", focus)}>
      <span className="text-body-sm">{children}</span> <ArrowRight aria-hidden className="size-4" />
    </Link>
  );
}

function StockSummary({ total, low, empty }: { total: number; low: number; empty: number }) {
  const groups = [
    { name: "Trên 3 chiếc", count: total - low - empty, color: "text-navy-700", start: 0 },
    { name: "Còn 1–3 chiếc", count: low, color: "text-brand-600", start: total - low - empty },
    { name: "Hết hàng", count: empty, color: "text-danger-600", start: total - empty },
  ];
  return (
    <section className={cn(panel, "flex flex-col p-5 sm:p-6")}>
      <h2 className="text-h3 text-navy-900">Tình trạng kho</h2>
      <div className="relative mx-auto my-5 grid size-40 place-items-center">
        <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 -rotate-90 fill-none" strokeWidth="10">
          <circle cx="50" cy="50" r="44" className="stroke-neutral-100" />
          {groups.map(({ count, start, name, color }) => count > 0 && (
            <circle
              key={name} cx="50" cy="50" r="44" className={cn("stroke-current", color)}
              pathLength={total} strokeDasharray={`${count} ${total}`} strokeDashoffset={-start}
            />
          ))}
        </svg>
        <p className="text-center text-caption text-fg-muted">
          <strong className="block text-h1 text-navy-900 tabular-nums">{total}</strong> Mã SKU
        </p>
      </div>
      <dl className="mt-auto space-y-3 text-body-sm">
        {groups.map(({ name, count, color }) => (
          <div key={name} className="flex justify-between gap-2">
            <dt className="flex items-center gap-2.5">
              <span aria-hidden className={cn("size-2.5 rounded-full bg-current", color)} /> {name}
            </dt>
            <dd className="font-semibold tabular-nums">{count}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function AdminDashboard() {
  const { data } = useAdmin();
  const { state: { orders } } = useShop();
  const variants = data.products.flatMap((product) =>
    product.variants.map((variant) => ({ ...variant, name: product.name, image: product.image })),
  );
  const alerts = variants.filter(({ stock }) => stock <= 3).sort((a, b) => a.stock - b.stock);
  const empty = alerts.filter(({ stock }) => stock === 0).length;
  const sales = orders.reduce((sum, order) => order.paid ? sum + order.total.grandTotal : sum, 0);
  const metrics = [
    { label: "Sản phẩm", value: data.products.filter(({ enabled }) => enabled).length, href: "/admin/products", icon: Package, tint: "text-brand-900 bg-brand-50" },
    { label: "Tồn kho", value: variants.reduce((sum, variant) => sum + variant.stock, 0), href: "/admin/inventory", icon: Boxes, tint: "text-info-600 bg-navy-50" },
    { label: "Đơn hàng", value: orders.length, href: "/admin/orders", icon: ShoppingBag, tint: "text-navy-700 bg-navy-50" },
    { label: "Doanh thu", value: formatVnd(sales), href: "/admin/orders", icon: Wallet, tint: "text-success-600 bg-success-50" },
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-h2 text-navy-900 sm:text-h1">Tổng quan cửa hàng</h1>
        <span className="text-caption text-fg-muted">Dữ liệu demo trên trình duyệt</span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {metrics.map(({ label, value, href, icon: Icon, tint }) => (
          <Link key={label} href={href} className={cn(panel, focus, "p-3 transition-colors hover:border-brand-400 min-[360px]:p-4 sm:p-5")}>
            <div className="flex items-center justify-between gap-1 text-caption font-medium text-navy-600 min-[360px]:text-body-sm">
              {label}
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-md sm:size-10", tint)}>
                <Icon aria-hidden className="size-5" />
              </span>
            </div>
            <p className="mt-2 text-h2 font-semibold text-navy-900 tabular-nums wrap-anywhere sm:text-h1">{value}</p>
          </Link>
        ))}
      </div>
      <div className="grid items-stretch gap-5 md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] sm:gap-6">
        <section className={cn(panel, "px-4 pt-3 pb-2 sm:px-6 sm:pt-4")}>
          <div className="flex flex-wrap items-center justify-between gap-x-2 pb-2">
            <h2 className="text-h3 text-navy-900">Tồn kho thấp</h2>
            <SectionLink href="/admin/inventory">Xem kho</SectionLink>
          </div>
          {alerts.length ? (
            <ul className="divide-y divide-navy-100">
              {alerts.slice(0, 5).map(({ id, image, name, label, stock }) => (
                <li key={id} className="flex items-center gap-2 py-2.5 min-[360px]:gap-3">
                  <Image src={image} alt="" width={56} height={42} className="aspect-4/3 w-11 rounded-sm min-[360px]:w-14 bg-neutral-100 object-cover" />
                  <div className="min-w-0 flex-1 text-body-sm font-medium">
                    <p className="truncate">{name}</p>
                    <p className="truncate text-caption text-fg-muted">{label}</p>
                  </div>
                  <StoreBadge status={stock ? "low-stock" : "needs-review"} className="shrink-0 tabular-nums">
                    <span className="text-caption">{stock ? `Còn ${stock} chiếc` : "Hết hàng"}</span>
                  </StoreBadge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-body-sm text-fg-muted">{variants.length ? "Tất cả mã hàng đều còn trên 3 chiếc." : "Chưa có mã hàng trong kho."}</p>
          )}
        </section>
        <StockSummary total={variants.length} low={alerts.length - empty} empty={empty} />
      </div>
      <section className={cn(panel, "px-4 pt-3 pb-4 sm:px-6 sm:pt-4")}>
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <h2 className="text-h3 text-navy-900">Đơn gần đây</h2>
          <SectionLink href="/admin/orders">Tất cả đơn</SectionLink>
        </div>
        {orders.length ? (
          <ul className="divide-y divide-navy-100">
            {orders.slice(0, 5).map((order) => (
              <li key={order.code}>
                <Link href={`/admin/orders/${order.code}`} className={cn("flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-sm text-body-sm font-medium hover:text-brand-900", focus)}>
                  {order.code} <span className="tabular-nums">{formatVnd(order.total.grandTotal)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex items-center justify-center gap-3 py-6 text-body-sm text-fg-muted">
            <ReceiptText aria-hidden className="size-7 text-navy-400" />
            Chưa có đơn hàng nào.
          </div>
        )}
      </section>
    </div>
  );
}
