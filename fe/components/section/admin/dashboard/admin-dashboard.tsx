"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Boxes,
  Package,
  ReceiptText,
  RefreshCw,
  ShoppingBag,
  Wallet,
} from "lucide-react";
import { EmptyState, StoreBadge, StoreButton, StoreSkeleton } from "@/components/storefront";
import { adminApi } from "@/lib/api";
import {
  formatLowStockVariantLabel,
  recentOrderCustomerLabel,
  stockSummarySegments,
  type AdminDashboardInventorySummary,
  type AdminDashboardSummary,
} from "@/lib/admin-dashboard";
import { orderStatusMeta, type OrderStatusTone } from "@/lib/admin-order";
import { formatVnd } from "@/lib/format";
import { cn } from "@/lib/utils";

const panel = "min-w-0 rounded-lg border border-navy-100 bg-bg";
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600";

const numberFormat = new Intl.NumberFormat("vi-VN");
const dateTimeFormat = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const STATUS_BADGE_CLASS: Record<OrderStatusTone, string> = {
  warning: "bg-warning-50 text-warning-600",
  success: "bg-success-50 text-success-600",
  navy: "bg-navy-50 text-navy-700",
  info: "bg-navy-50 text-info-600",
  muted: "bg-bg-subtle text-fg-muted",
};

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: AdminDashboardSummary };

function SectionLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md font-medium text-navy-600 hover:text-brand-900",
        focus,
      )}
    >
      <span className="text-body-sm">{children}</span> <ArrowRight aria-hidden className="size-4" />
    </Link>
  );
}

function StockSummary({ summary }: { summary: AdminDashboardInventorySummary }) {
  const { total, groups } = stockSummarySegments(summary);

  return (
    <section className={cn(panel, "flex flex-col p-5 sm:p-6")}>
      <h2 className="text-h3 text-navy-900">Tình trạng kho</h2>
      <div className="relative mx-auto my-5 grid size-40 place-items-center">
        <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 -rotate-90 fill-none" strokeWidth="10">
          <circle cx="50" cy="50" r="44" className="stroke-neutral-100" />
          {total > 0 &&
            groups.map(({ count, start, name, color }) =>
              count > 0 ? (
                <circle
                  key={name}
                  cx="50"
                  cy="50"
                  r="44"
                  className={cn("stroke-current", color)}
                  pathLength={total}
                  strokeDasharray={`${count} ${total}`}
                  strokeDashoffset={-start}
                />
              ) : null,
            )}
        </svg>
        <p className="text-center text-caption text-fg-muted">
          <strong className="block text-h1 text-navy-900 tabular-nums">
            {numberFormat.format(total)}
          </strong>{" "}
          Mã SKU
        </p>
      </div>
      <dl className="mt-auto space-y-3 text-body-sm">
        {groups.map(({ name, count, color }) => (
          <div key={name} className="flex justify-between gap-2">
            <dt className="flex items-center gap-2.5">
              <span aria-hidden className={cn("size-2.5 rounded-full bg-current", color)} /> {name}
            </dt>
            <dd className="font-semibold tabular-nums">{numberFormat.format(count)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-5 sm:space-y-6">
      <span className="sr-only">Đang tải số liệu tổng quan…</span>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className={cn(panel, "space-y-3 p-4 sm:p-5")}>
            <StoreSkeleton className="h-4 w-24" />
            <StoreSkeleton className="h-8 w-28" />
          </div>
        ))}
      </div>
      <div className="grid gap-5 md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] sm:gap-6">
        <div className={cn(panel, "space-y-3 p-5")}>
          <StoreSkeleton className="h-5 w-36" />
          {Array.from({ length: 4 }, (_, index) => (
            <StoreSkeleton key={index} className="h-12 w-full" />
          ))}
        </div>
        <div className={cn(panel, "space-y-4 p-5")}>
          <StoreSkeleton className="h-5 w-32" />
          <StoreSkeleton className="mx-auto size-40 rounded-full" />
          <StoreSkeleton className="h-4 w-full" />
        </div>
      </div>
    </div>
  );
}

function formatCreatedAt(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dateTimeFormat.format(date);
}

export function AdminDashboard() {
  const [reloadTick, setReloadTick] = useState(0);
  const [loadState, setLoadState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoadState({ status: "loading" });
      try {
        const data = await adminApi.get<AdminDashboardSummary>("dashboard", {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setLoadState({ status: "ready", data });
      } catch (cause) {
        if (controller.signal.aborted) return;
        setLoadState({
          status: "error",
          message: cause instanceof Error ? cause.message : "Không thể tải số liệu tổng quan.",
        });
      }
    }

    void load();
    return () => controller.abort();
  }, [reloadTick]);

  const data = loadState.status === "ready" ? loadState.data : null;

  const metrics = data
    ? [
        {
          label: "Sản phẩm đang bán",
          value: numberFormat.format(data.active_products),
          sub: `${numberFormat.format(data.inventory_summary.total_skus)} SKU hoạt động`,
          href: "/admin/products",
          icon: Package,
          tint: "text-brand-900 bg-brand-50",
        },
        {
          label: "Còn bán trong kho",
          value: numberFormat.format(data.inventory_summary.total_available),
          sub: `${numberFormat.format(data.inventory_summary.low_stock_skus + data.inventory_summary.out_of_stock_skus)} SKU cần bổ sung`,
          href: "/admin/inventory",
          icon: Boxes,
          tint: "text-info-600 bg-navy-50",
        },
        {
          label: "Tổng đơn hàng",
          value: numberFormat.format(data.total_orders),
          sub: `${numberFormat.format(data.paid_orders)} đơn đã thanh toán`,
          href: "/admin/orders",
          icon: ShoppingBag,
          tint: "text-navy-700 bg-navy-50",
        },
        {
          label: "Doanh thu đã thu",
          value: formatVnd(data.revenue_minor),
          sub: "Chỉ tính đơn đã thanh toán",
          href: "/admin/orders",
          icon: Wallet,
          tint: "text-success-600 bg-success-50",
        },
      ]
    : [];

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-h2 text-navy-900 sm:text-h1">Tổng quan cửa hàng</h1>
          <p className="mt-1 text-body-sm text-fg-muted">
            Số liệu tổng hợp trực tiếp từ đơn hàng và tồn kho toàn cửa hàng.
          </p>
        </div>
        <StoreButton
          variant="secondary"
          size="md"
          disabled={loadState.status === "loading"}
          onClick={() => setReloadTick((value) => value + 1)}
        >
          <RefreshCw aria-hidden className="size-4" />
          Làm mới
        </StoreButton>
      </div>

      {loadState.status === "loading" ? <DashboardSkeleton /> : null}

      {loadState.status === "error" ? (
        <div role="alert" className={cn(panel, "p-4 sm:p-6")}>
          <EmptyState
            icon={<AlertCircle aria-hidden className="size-8 text-danger-600" />}
            title="Không thể tải số liệu tổng quan"
            description={loadState.message}
          >
            <StoreButton
              variant="secondary"
              size="md"
              onClick={() => setReloadTick((value) => value + 1)}
            >
              Thử lại
            </StoreButton>
          </EmptyState>
        </div>
      ) : null}

      {data ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {metrics.map(({ label, value, sub, href, icon: Icon, tint }) => (
              <Link
                key={label}
                href={href}
                className={cn(
                  panel,
                  focus,
                  "p-3 transition-colors hover:border-brand-400 min-[360px]:p-4 sm:p-5",
                )}
              >
                <div className="flex items-center justify-between gap-1 text-caption font-medium text-navy-600 min-[360px]:text-body-sm">
                  {label}
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-md sm:size-10", tint)}>
                    <Icon aria-hidden className="size-5" />
                  </span>
                </div>
                <p className="mt-2 text-h2 font-semibold text-navy-900 tabular-nums wrap-anywhere sm:text-h1">
                  {value}
                </p>
                <p className="mt-1 text-caption text-fg-muted tabular-nums">{sub}</p>
              </Link>
            ))}
          </div>

          <div className="grid items-stretch gap-5 md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] sm:gap-6">
            <section className={cn(panel, "px-4 pt-3 pb-2 sm:px-6 sm:pt-4")}>
              <div className="flex flex-wrap items-center justify-between gap-x-2 pb-2">
                <h2 className="text-h3 text-navy-900">Hàng sắp hết toàn shop</h2>
                <SectionLink href="/admin/inventory">Xem kho</SectionLink>
              </div>
              {data.low_stock_items.length ? (
                <ul className="divide-y divide-navy-100">
                  {data.low_stock_items.map((item) => (
                    <li key={item.variant_id}>
                      <Link
                        href={`/admin/inventory?product_id=${item.product_id}`}
                        className={cn(
                          "flex items-center gap-2 rounded-sm py-2.5 transition-colors hover:bg-bg-subtle/60 min-[360px]:gap-3",
                          focus,
                        )}
                      >
                        <span className="relative grid aspect-4/3 w-11 shrink-0 place-items-center overflow-hidden rounded-sm bg-navy-50 text-navy-700 min-[360px]:w-14">
                          <Package aria-hidden className="size-4" />
                          {item.image_url && !item.image_url.startsWith("//") ? (
                            <Image
                              src={item.image_url}
                              alt=""
                              fill
                              unoptimized
                              className="object-cover"
                              onError={(event) => {
                                event.currentTarget.hidden = true;
                              }}
                            />
                          ) : null}
                        </span>
                        <div className="min-w-0 flex-1 text-body-sm font-medium">
                          <p className="truncate text-fg">{item.product_name}</p>
                          <p className="truncate text-caption text-fg-muted">
                            {formatLowStockVariantLabel(item)}
                          </p>
                        </div>
                        <StoreBadge
                          status={item.available_quantity > 0 ? "low-stock" : "needs-review"}
                          className="shrink-0 tabular-nums"
                        >
                          <span className="text-caption">
                            {item.available_quantity > 0
                              ? `Còn ${numberFormat.format(item.available_quantity)} chiếc`
                              : "Hết hàng"}
                          </span>
                        </StoreBadge>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-8 text-body-sm text-fg-muted">
                  {data.inventory_summary.total_skus > 0
                    ? "Tất cả mã hàng đang bán đều còn trên 3 chiếc."
                    : "Chưa có mã hàng nào trong kho."}
                </p>
              )}
            </section>

            <StockSummary summary={data.inventory_summary} />
          </div>

          <section className={cn(panel, "px-4 pt-3 pb-4 sm:px-6 sm:pt-4")}>
            <div className="flex flex-wrap items-center justify-between gap-x-2">
              <h2 className="text-h3 text-navy-900">Đơn gần đây</h2>
              <SectionLink href="/admin/orders">Tất cả đơn</SectionLink>
            </div>
            {data.recent_orders.length ? (
              <ul className="divide-y divide-navy-100">
                {data.recent_orders.map((order) => {
                  const meta = orderStatusMeta(order.status);
                  return (
                    <li key={order.order_code}>
                      <Link
                        href={`/admin/orders/${order.order_code}`}
                        className={cn(
                          "flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-sm py-2.5 text-body-sm transition-colors hover:bg-bg-subtle/60",
                          focus,
                        )}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-semibold text-navy-900">
                              {order.order_code}
                            </span>
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full px-2 py-0.5 text-caption font-medium",
                                STATUS_BADGE_CLASS[meta.tone],
                              )}
                            >
                              {meta.label}
                            </span>
                          </div>
                          <p className="mt-0.5 text-caption text-fg-muted">
                            {recentOrderCustomerLabel(order)} · {numberFormat.format(order.item_count)} sản phẩm ·{" "}
                            <span className="tabular-nums">{formatCreatedAt(order.created_at)}</span>
                          </p>
                        </div>
                        <span className="font-semibold text-navy-900 tabular-nums">
                          {formatVnd(order.total_minor)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="flex items-center justify-center gap-3 py-6 text-body-sm text-fg-muted">
                <ReceiptText aria-hidden className="size-7 text-navy-400" />
                Chưa có đơn hàng nào.
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
