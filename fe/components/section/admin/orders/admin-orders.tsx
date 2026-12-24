"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Search,
  ShoppingBag,
} from "lucide-react";
import { StoreButton } from "@/components/storefront/button";
import { Button, buttonVariants } from "@/components/ui/button";
import { adminApi } from "@/lib/api";
import {
  adminOrderListPath,
  ORDER_STATUS_OPTIONS,
  orderCustomerName,
  orderEmptyMessage,
  orderStatusMeta,
  totalOrderPages,
  type OrderStatusFilter,
  type OrderStatusTone,
} from "@/lib/admin-order";
import { formatVnd } from "@/lib/format";
import { formatPrice } from "@/lib/storefront/catalog";
import { useShop, type OrderStatus } from "@/lib/storefront/store";
import type { AdminOrdersPage } from "@/lib/types";
import { AdminEmpty, AdminHeading } from "../layout/admin-heading";

const PAGE_SIZE = 20;

const badgeToneClass: Record<OrderStatusTone, string> = {
  warning: "bg-brand-50 text-warning-600",
  success: "bg-success-50 text-success-600",
  navy: "bg-navy-50 text-navy-700",
  info: "bg-navy-50 text-info-600",
  muted: "bg-neutral-100 text-fg-muted",
};

const orderDateFormat = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});

function formatOrderDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : orderDateFormat.format(date);
}

function OrderStatusBadge({ status }: { status: string }) {
  const meta = orderStatusMeta(status);
  return (
    <span
      className={`inline-flex h-6 items-center rounded-sm px-2 text-caption whitespace-nowrap ${badgeToneClass[meta.tone]}`}
    >
      {meta.label}
    </span>
  );
}

export function AdminOrders() {
  const [searchInput, setSearchInput] = useState("");
  const [request, setRequest] = useState<{
    query: string;
    status: OrderStatusFilter;
    page: number;
    tick: number;
  }>({
    query: "",
    status: "",
    page: 1,
    tick: 0,
  });

  const [data, setData] = useState<AdminOrdersPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const result = await adminApi.get<AdminOrdersPage>(
          adminOrderListPath(request.query, request.status, request.page, PAGE_SIZE),
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        const lastPage = totalOrderPages(result.total, result.page_size);
        if (request.page > lastPage) {
          setRequest((previous) => ({ ...previous, page: lastPage }));
          return;
        }
        setData(result);
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Không tải được danh sách đơn hàng.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [request]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRequest((previous) => ({ ...previous, query: searchInput.trim(), page: 1 }));
  }

  function clearFilters() {
    setSearchInput("");
    setRequest((previous) => ({ ...previous, query: "", status: "", page: 1 }));
  }

  const pages = data ? totalOrderPages(data.total, data.page_size) : 1;
  const hasFilters = Boolean(request.query || request.status);

  return (
    <>
      <AdminHeading
        title="Đơn hàng"
        description="Tra cứu đơn hàng theo mã đơn, email hoặc tên khách và theo dõi trạng thái xử lý."
      />

      <section
        aria-label="Danh sách đơn hàng"
        className="min-w-0 overflow-hidden rounded-xl border border-border bg-bg"
      >
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
          <h2 className="flex items-center gap-2 font-semibold text-fg">
            Danh sách đơn hàng
            {data && (
              <span className="rounded-full bg-navy-50 px-2 text-caption tabular-nums text-navy-700">
                {data.total}
              </span>
            )}
          </h2>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label className="min-w-44">
              <span className="sr-only">Lọc theo trạng thái</span>
              <select
                aria-label="Lọc theo trạng thái"
                value={request.status}
                onChange={(event) => {
                  const nextStatus = event.target.value as OrderStatusFilter;
                  setRequest((previous) => ({ ...previous, status: nextStatus, page: 1 }));
                }}
                className="h-11 w-full rounded-sm border border-border bg-bg px-3 text-body-sm text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
              >
                {ORDER_STATUS_OPTIONS.map((option) => (
                  <option key={option.value || "all"} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <form role="search" className="flex gap-2" onSubmit={handleSearch}>
              <label className="relative min-w-0 flex-1 sm:w-64">
                <span className="sr-only">Tìm theo mã đơn, email hoặc tên khách</span>
                <Search
                  aria-hidden
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted"
                />
                <input
                  type="search"
                  maxLength={100}
                  placeholder="Mã đơn, email hoặc tên khách…"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  className="h-11 w-full rounded-sm border border-border bg-bg pl-9 pr-3 text-body-sm text-fg placeholder:text-fg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                />
              </label>
              <StoreButton type="submit" variant="secondary">
                Tìm
              </StoreButton>
            </form>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 bg-danger-50 px-4 py-3 text-body-sm text-danger-600"
          >
            <span>{error}</span>
            <StoreButton
              variant="ghost"
              size="sm"
              onClick={() => setRequest((previous) => ({ ...previous, tick: previous.tick + 1 }))}
            >
              Thử lại
            </StoreButton>
          </div>
        )}

        {loading && (
          <p role="status" className="px-4 py-3 text-body-sm text-fg-muted">
            Đang tải danh sách đơn hàng…
          </p>
        )}

        {data &&
          (data.items.length > 0 ? (
            <div className="max-h-[65dvh] overflow-auto">
              <table className="w-full text-left text-body-sm">
                <thead className="sticky top-0 z-10 border-b border-border bg-bg-subtle text-caption text-fg-muted">
                  <tr>
                    <th scope="col" className="px-4 py-2.5">Mã đơn</th>
                    <th scope="col" className="px-4 py-2.5">Khách hàng</th>
                    <th scope="col" className="hidden px-4 py-2.5 md:table-cell">Ngày đặt</th>
                    <th scope="col" className="px-4 py-2.5">Trạng thái</th>
                    <th scope="col" className="px-4 py-2.5 text-right">Tổng tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.items.map((order) => (
                    <tr key={order.order_code} className="h-11 hover:bg-bg-subtle">
                      <th scope="row" className="px-4 py-2.5 font-mono text-caption font-semibold text-fg">
                        <Link
                          href={`/admin/orders/${encodeURIComponent(order.order_code)}`}
                          className="inline-flex items-center gap-1 text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                        >
                          {order.order_code}
                          <ArrowUpRight aria-hidden className="size-3.5" />
                        </Link>
                        <div className="mt-0.5 font-sans text-caption font-normal text-fg-muted md:hidden">
                          {formatOrderDate(order.created_at)}
                        </div>
                      </th>
                      <td className="px-4 py-2.5 text-fg">
                        <div className="font-medium">{orderCustomerName(order)}</div>
                        {order.customer.email && (
                          <div className="text-caption text-fg-muted">{order.customer.email}</div>
                        )}
                      </td>
                      <td className="hidden px-4 py-2.5 tabular-nums text-fg-muted md:table-cell">
                        {formatOrderDate(order.created_at)}
                      </td>
                      <td className="px-4 py-2.5">
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        <div className="font-semibold text-fg">{formatVnd(order.total_minor)}</div>
                        <div className="text-caption text-fg-muted">{order.item_count} món</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid justify-items-center gap-2 px-4 py-12 text-center">
              <ShoppingBag aria-hidden className="size-7 text-fg-muted" />
              <h3 className="font-semibold text-fg">
                {hasFilters ? "Không có đơn hàng phù hợp" : "Chưa có đơn hàng"}
              </h3>
              <p className="max-w-md text-body-sm text-fg-muted">
                {orderEmptyMessage(request.query, request.status)}
              </p>
              {hasFilters && (
                <StoreButton variant="secondary" onClick={clearFilters}>
                  Xóa bộ lọc
                </StoreButton>
              )}
            </div>
          ))}

        {data && data.total > 0 && (
          <nav
            aria-label="Phân trang đơn hàng"
            className="flex items-center justify-between border-t border-border px-4 py-1.5 text-body-sm"
          >
            <span className="tabular-nums text-fg-muted">
              Trang {data.page} / {pages}
            </span>
            <div className="flex gap-1">
              <StoreButton
                variant="ghost"
                aria-label="Trang trước"
                disabled={loading || data.page <= 1}
                onClick={() =>
                  setRequest((previous) => ({ ...previous, page: previous.page - 1 }))
                }
              >
                <ChevronLeft aria-hidden />
              </StoreButton>
              <StoreButton
                variant="ghost"
                aria-label="Trang sau"
                disabled={loading || data.page >= pages}
                onClick={() =>
                  setRequest((previous) => ({ ...previous, page: previous.page + 1 }))
                }
              >
                <ChevronRight aria-hidden />
              </StoreButton>
            </div>
          </nav>
        )}
      </section>
    </>
  );
}

const legacyStatusLabel: Record<OrderStatus, string> = {
  pending: "Awaiting payment",
  failed: "Payment failed",
  confirmed: "Confirmed",
  shipped: "Shipped",
  delivered: "Delivered",
};

const legacyDateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

export function AdminOrderDetail({ code }: { code: string }) {
  const { ready, state, advanceOrder } = useShop();
  const order = state.orders.find((entry) => entry.code === code);
  return (
    <>
      <Link
        href="/admin/orders"
        className={buttonVariants({ variant: "ghost", className: "-ml-2 mb-4" })}
      >
        <ArrowLeft size={16} aria-hidden /> All orders
      </Link>
      <AdminHeading
        title={code}
        description={
          order ? `Placed ${legacyDateFormat.format(new Date(order.date))}` : "Review a demo order."
        }
      />
      {!order ? (
        <div className="rounded-2xl border bg-white">
          <AdminEmpty>
            {ready ? "This order is not available in this browser." : "Loading demo order…"}
          </AdminEmpty>
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
          <section className="rounded-2xl border bg-white p-5">
            <h2 className="text-xl font-bold">Items</h2>
            <ul className="mt-3 divide-y">
              {order.lines.map((line) => (
                <li key={line.variantId} className="flex justify-between gap-3 py-4 text-sm">
                  <div>
                    <p className="font-medium">{line.name}</p>
                    <p className="text-zinc-600">
                      {[line.size, line.color, "Qty " + line.quantity].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <span className="shrink-0 font-medium">
                    {formatPrice(line.unitPrice * line.quantity)}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2 border-t pt-4 text-sm">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd>{formatPrice(order.total.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Discount</dt>
                <dd>−{formatPrice(order.total.discount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Shipping</dt>
                <dd>{formatPrice(order.total.shipping)}</dd>
              </div>
              <div className="flex justify-between font-semibold">
                <dt>Total</dt>
                <dd>{formatPrice(order.total.grandTotal)}</dd>
              </div>
            </dl>
          </section>
          <section className="self-start rounded-2xl border bg-white p-5">
            <h2 className="text-xl font-bold">Delivery</h2>
            <p className="mt-3 inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900">
              {legacyStatusLabel[order.status]}
            </p>
            <address className="mt-4 text-sm leading-relaxed text-zinc-600 not-italic">
              {order.address.name}
              <br />
              {order.address.line1}
              <br />
              {order.address.city} {order.address.postalCode}
              <br />
              {order.address.phone}
            </address>
            {order.paid && order.status !== "delivered" && (
              <Button className="mt-5" onClick={() => advanceOrder(order.code)}>
                {order.status === "confirmed" ? "Mark shipped" : "Mark delivered"}
              </Button>
            )}
          </section>
        </div>
      )}
    </>
  );
}
