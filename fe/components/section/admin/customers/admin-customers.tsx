"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, Award, Search, X } from "lucide-react";
import { StoreButton, storeInputClasses } from "@/components/storefront";
import { adminApi, ApiRequestError } from "@/lib/api";
import {
  adminCustomerListPath,
  customerDisplayName,
  customerEmptyMessage,
  vipTierMeta,
  type AdminCustomerDetail,
  type AdminCustomerPage,
  type AdminVipTier,
} from "@/lib/admin-customer";
import {
  adminOrderListPath,
  ORDER_STATUS_OPTIONS,
  orderStatusMeta,
  totalOrderPages,
  type OrderStatusFilter,
  type OrderStatusTone,
} from "@/lib/admin-order";
import { formatVnd } from "@/lib/format";
import type { AdminOrdersPage } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AdminEmpty, AdminHeading } from "../layout/admin-heading";

type Result<T> = { path: string; attempt: number } & ({ data: T } | { error: string });

const card = "min-w-0 overflow-hidden rounded-lg border border-navy-100 bg-bg";
const detailLink =
  "font-semibold text-navy-900 underline-offset-4 hover:text-brand-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600";
const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" });
const countFormat = new Intl.NumberFormat("vi-VN");

function formatSafeCount(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? countFormat.format(value) : "—";
}

function formatSafeVnd(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? formatVnd(value) : "—";
}

const ORDER_STATUS_TONE: Record<OrderStatusTone, string> = {
  warning: "bg-warning-50 text-warning-600",
  success: "bg-success-50 text-success-600",
  navy: "bg-navy-50 text-navy-700",
  info: "bg-navy-50 text-info-600",
  muted: "bg-bg-subtle text-fg-muted",
};

function useAdminData<T>(path: string, fallback: string) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void adminApi
      .get<T>(path, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]) })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ path, attempt, data });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        const message =
          error instanceof ApiRequestError && error.status === 404
            ? "Không tìm thấy khách hàng."
            : fallback;
        setResult({ path, attempt, error: message });
      });
    return () => controller.abort();
  }, [attempt, fallback, path]);

  const current = result?.path === path && result.attempt === attempt ? result : null;
  return { current, retry: () => setAttempt((previous) => previous + 1) };
}

function VipTierBadge({ tier }: { tier: AdminVipTier | null | undefined }) {
  const meta = vipTierMeta(tier);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-caption font-medium whitespace-nowrap",
        meta.tone === "vip"
          ? "bg-brand-100 text-brand-900"
          : "bg-navy-50 text-navy-700",
      )}
    >
      {meta.tone === "vip" ? <Award aria-hidden="true" className="size-3.5" /> : null}
      {meta.label}
    </span>
  );
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 bg-danger-50 px-4 py-3">
      <p role="alert" className="text-body-sm text-danger-600">
        {message}
      </p>
      <StoreButton variant="secondary" size="sm" onClick={onRetry}>
        Thử lại
      </StoreButton>
    </div>
  );
}

function Pager({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const pages = totalOrderPages(total, pageSize);
  if (pages <= 1) return null;
  return (
    <nav
      aria-label="Phân trang"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-body-sm"
    >
      <span className="text-fg-muted tabular-nums">
        Trang {page} / {pages}
      </span>
      <div className="flex gap-2">
        <StoreButton
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          Trang trước
        </StoreButton>
        <StoreButton
          variant="secondary"
          size="sm"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
        >
          Trang sau
        </StoreButton>
      </div>
    </nav>
  );
}

export function AdminCustomers() {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const path = adminCustomerListPath(query, page);
  const { current, retry } = useAdminData<AdminCustomerPage>(
    path,
    "Không thể tải danh sách khách hàng.",
  );

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery(input.trim());
    setPage(1);
  }

  function clearSearch() {
    setInput("");
    setQuery("");
    setPage(1);
  }

  return (
    <>
      <AdminHeading
        title="Khách hàng"
        description="Tìm khách hàng theo tên hoặc email, theo dõi tổng chi tiêu đơn hoàn tất và hạng VIP."
      />
      <section aria-label="Danh sách khách hàng" className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <form
            role="search"
            className="flex w-full items-center gap-2 sm:max-w-md"
            onSubmit={search}
          >
            <div className="relative min-w-0 flex-1">
              <label htmlFor="admin-customer-search" className="sr-only">
                Tìm khách hàng theo tên hoặc email
              </label>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
              />
              <input
                id="admin-customer-search"
                type="search"
                value={input}
                maxLength={254}
                placeholder="Tìm theo tên hoặc email…"
                onChange={(event) => setInput(event.target.value)}
                className={cn(storeInputClasses, "pl-9 pr-10")}
              />
              {input ? (
                <button
                  type="button"
                  aria-label="Xóa từ khóa tìm kiếm"
                  onClick={clearSearch}
                  className="absolute top-1/2 right-1 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-sm text-fg-muted hover:bg-bg-subtle hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              ) : null}
            </div>
            <StoreButton type="submit" variant="secondary" size="md">
              Tìm
            </StoreButton>
          </form>

          {current && "data" in current ? (
            <p className="text-body-sm text-fg-muted tabular-nums">
              Tổng {countFormat.format(current.data.total)} khách hàng
            </p>
          ) : null}
        </div>

        {!current ? (
          <p role="status" className="p-4 text-body-sm text-fg-muted">
            Đang tải khách hàng…
          </p>
        ) : "error" in current ? (
          <LoadError message={current.error} onRetry={retry} />
        ) : current.data.items.length === 0 ? (
          <>
            <AdminEmpty>{customerEmptyMessage(query)}</AdminEmpty>
            <Pager
              page={page}
              pageSize={current.data.page_size}
              total={current.data.total}
              onChange={setPage}
            />
          </>
        ) : (
          <>
            <div className="max-h-[65dvh] overflow-auto">
              <table className="w-full border-collapse text-left text-body-sm" aria-label="Danh sách khách hàng">
                <thead className="sticky top-0 z-10 border-b border-border bg-bg-subtle text-caption text-fg-muted">
                  <tr className="h-11">
                    <th scope="col" className="px-4 py-2.5 font-semibold">Khách hàng</th>
                    <th scope="col" className="hidden px-4 py-2.5 font-semibold md:table-cell">Email</th>
                    <th scope="col" className="hidden px-4 py-2.5 font-semibold xl:table-cell">Số điện thoại</th>
                    <th scope="col" className="hidden px-3 py-2.5 text-right font-semibold whitespace-nowrap sm:table-cell">Số đơn</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold whitespace-nowrap">Chi tiêu hoàn tất</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold whitespace-nowrap">Hạng VIP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {current.data.items.map((customer) => (
                    <tr key={customer.id} className="min-h-11 transition-colors hover:bg-bg-subtle/60">
                      <th scope="row" className="h-11 px-4 py-2.5 text-left font-medium">
                        <Link className={detailLink} href={`/admin/customers/${customer.id}`}>
                          {customerDisplayName(customer)}
                        </Link>
                        <div className="mt-0.5 text-caption font-normal text-fg-muted break-all md:hidden">
                          {customer.email || "—"}
                        </div>
                      </th>
                      <td className="hidden h-11 px-4 py-2.5 text-fg-muted break-all md:table-cell">
                        {customer.email || "—"}
                      </td>
                      <td className="hidden h-11 px-4 py-2.5 tabular-nums text-fg-muted xl:table-cell">
                        {customer.phone_number || "—"}
                      </td>
                      <td className="hidden h-11 px-3 py-2.5 text-right tabular-nums text-fg-muted sm:table-cell">
                        {formatSafeCount(customer.order_count)}
                      </td>
                      <td className="h-11 px-4 py-2.5 text-right font-medium text-fg tabular-nums whitespace-nowrap">
                        {formatSafeVnd(customer.total_spent_minor)}
                      </td>
                      <td className="h-11 px-4 py-2.5">
                        <VipTierBadge tier={customer.vip_tier} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager
              page={page}
              pageSize={current.data.page_size}
              total={current.data.total}
              onChange={setPage}
            />
          </>
        )}
      </section>
    </>
  );
}

function CustomerOrders({ customerId }: { customerId: number }) {
  const [status, setStatus] = useState<OrderStatusFilter>("");
  const [page, setPage] = useState(1);
  const path = `${adminOrderListPath("", status, page)}&customer_id=${customerId}`;
  const { current, retry } = useAdminData<AdminOrdersPage>(
    path,
    "Không thể tải đơn hàng của khách này.",
  );

  return (
    <section className={card} aria-labelledby="customer-orders">
      <div className="space-y-3 border-b border-border p-4">
        <h2 id="customer-orders" className="text-h3 text-navy-900">
          Lịch sử đơn hàng
        </h2>
        <div role="group" aria-label="Lọc đơn theo trạng thái" className="flex flex-wrap gap-1.5">
          {ORDER_STATUS_OPTIONS.map((option) => {
            const active = status === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setStatus(option.value);
                  setPage(1);
                }}
                className={cn(
                  "inline-flex h-9 items-center rounded-md px-3 text-caption font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
                  active
                    ? "bg-brand-600 text-neutral-0"
                    : "bg-navy-50 text-navy-700 hover:bg-navy-100",
                )}
              >
                {option.value ? option.label : "Tất cả"}
              </button>
            );
          })}
        </div>
      </div>

      {!current ? (
        <p role="status" className="p-4 text-body-sm text-fg-muted">
          Đang tải đơn hàng…
        </p>
      ) : "error" in current ? (
        <LoadError message={current.error} onRetry={retry} />
      ) : (
        <>
          {current.data.items.length === 0 ? (
            <AdminEmpty>
              {status ? "Không có đơn hàng ở trạng thái này." : "Khách hàng này chưa có đơn hàng."}
            </AdminEmpty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-body-sm" aria-label="Đơn hàng của khách">
                <thead className="border-b border-border bg-bg-subtle text-caption text-fg-muted">
                  <tr className="h-11">
                    <th scope="col" className="px-4 py-2.5 font-semibold">Mã đơn</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Ngày đặt</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Trạng thái</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold">Tổng tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {current.data.items.map((order) => {
                    const meta = orderStatusMeta(order.status);
                    return (
                      <tr key={order.order_code} className="min-h-11 transition-colors hover:bg-bg-subtle/60">
                        <td className="h-11 px-4 py-2.5 font-mono">
                          <Link
                            className={detailLink}
                            href={`/admin/orders/${encodeURIComponent(order.order_code)}`}
                          >
                            {order.order_code}
                          </Link>
                        </td>
                        <td className="h-11 px-4 py-2.5 text-fg-muted tabular-nums">
                          {dateFormat.format(new Date(order.created_at))}
                        </td>
                        <td className="h-11 px-4 py-2.5">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-sm px-2 py-0.5 text-caption font-medium whitespace-nowrap",
                              ORDER_STATUS_TONE[meta.tone],
                            )}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="h-11 px-4 py-2.5 text-right font-medium text-fg tabular-nums whitespace-nowrap">
                          {formatVnd(order.total_minor)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Pager
            page={page}
            pageSize={current.data.page_size}
            total={current.data.total}
            onChange={setPage}
          />
        </>
      )}
    </section>
  );
}

function CustomerFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-caption font-medium text-fg-muted">{label}</dt>
      <dd className="mt-1 wrap-anywhere text-body-sm font-semibold text-navy-900">{children}</dd>
    </div>
  );
}

export function AdminCustomerDetails({ customerId }: { customerId: number }) {
  const { current, retry } = useAdminData<AdminCustomerDetail>(
    `customers/${customerId}`,
    "Không thể tải thông tin khách hàng.",
  );

  const tierMeta = current && "data" in current ? vipTierMeta(current.data.vip_tier) : null;

  return (
    <>
      <Link
        href="/admin/customers"
        className="mb-3 inline-flex min-h-11 items-center gap-1.5 rounded-md text-body-sm font-medium text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        <ArrowLeft aria-hidden="true" className="size-4" /> Danh sách khách hàng
      </Link>
      {!current ? (
        <p role="status" className="text-body-sm text-fg-muted">
          Đang tải thông tin khách hàng…
        </p>
      ) : "error" in current ? (
        <LoadError message={current.error} onRetry={retry} />
      ) : (
        <>
          <AdminHeading
            title={customerDisplayName(current.data)}
            description={`Mã khách hàng #${customerId} · Hạng VIP tính tự động từ tổng chi tiêu đơn đã hoàn tất.`}
          />
          <dl className={`${card} mb-5 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-5`}>
            <CustomerFact label="Email">{current.data.email || "—"}</CustomerFact>
            <CustomerFact label="Số điện thoại">
              <span className="tabular-nums">{current.data.phone_number || "—"}</span>
            </CustomerFact>
            <CustomerFact label="Tổng số đơn">
              <span className="tabular-nums">{formatSafeCount(current.data.order_count)}</span>
            </CustomerFact>
            <CustomerFact label="Chi tiêu đơn hoàn tất">
              <span className="tabular-nums">{formatSafeVnd(current.data.total_spent_minor)}</span>
            </CustomerFact>
            <CustomerFact label="Hạng VIP">
              <div className="flex flex-col items-start gap-1">
                <VipTierBadge tier={current.data.vip_tier} />
                {tierMeta ? (
                  <span className="text-caption font-normal text-fg-muted">
                    {tierMeta.thresholdHint}
                  </span>
                ) : null}
              </div>
            </CustomerFact>
          </dl>
          <CustomerOrders customerId={customerId} />
        </>
      )}
    </>
  );
}
