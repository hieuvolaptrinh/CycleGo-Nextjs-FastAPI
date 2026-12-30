"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowLeft, Award, Crown, Search, ShoppingBag, Users, Wallet, X } from "lucide-react";
import { StoreButton, storeInputClasses } from "@/components/storefront";
import { adminApi, ApiRequestError } from "@/lib/api";
import {
  adminCustomerListPath,
  customerDisplayName,
  customerEmptyMessage,
  vipTierMeta,
  type AdminCustomerDetail,
  type AdminCustomerPage,
  type AdminCustomerSummary,
  type AdminVipTier,
} from "@/lib/admin-customer";
import {
  adminOrderListPath,
  ORDER_STATUS_OPTIONS,
  orderStatusMeta,
  type OrderStatusFilter,
  type OrderStatusTone,
} from "@/lib/admin-order";
import { formatVnd } from "@/lib/format";
import type { AdminOrdersPage } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AdminDataTable } from "../layout/admin-data-table";
import { AdminEmpty, AdminHeading, AdminKpiCard } from "../layout/admin-heading";
import { AdminNotesPanel } from "../layout/admin-notes-panel";
import { AdminPagination } from "../layout/admin-pagination";

type Result<T> = { path: string; attempt: number } & ({ data: T } | { error: string });
type CustomerGroupFilter = "all" | "vip" | "member" | "high-spend" | "new";

const HIGH_SPEND_THRESHOLD = 10_000_000;
const card = "min-w-0 overflow-hidden rounded-xl border border-border bg-bg shadow-2xs";
const detailLink =
  "font-semibold text-navy-900 underline-offset-4 hover:text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600";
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

const GROUP_FILTERS: Array<{ value: CustomerGroupFilter; label: string }> = [
  { value: "all", label: "Tất cả" },
  { value: "vip", label: "Khách VIP" },
  { value: "member", label: "Thành viên thường" },
  { value: "high-spend", label: "Chi tiêu ≥ 10 triệu" },
  { value: "new", label: "Chưa có đơn" },
];

function customerGroupTag(customer: AdminCustomerSummary): string {
  const tier = vipTierMeta(customer.vip_tier);
  if (tier.tone === "vip") return `Nhóm ${tier.label}`;
  if ((customer.total_spent_minor ?? 0) >= HIGH_SPEND_THRESHOLD) return "Tiềm năng cao";
  if ((customer.order_count ?? 0) === 0) return "Khách mới";
  return "Thành viên";
}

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
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-caption font-medium whitespace-nowrap",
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
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-danger-50 px-4 py-3">
      <p role="alert" className="text-body-sm text-danger-600">
        {message}
      </p>
      <StoreButton variant="secondary" size="sm" onClick={onRetry}>
        Thử lại
      </StoreButton>
    </div>
  );
}

export function AdminCustomers() {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState<CustomerGroupFilter>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const path = adminCustomerListPath(query, page, pageSize);
  const { current, retry } = useAdminData<AdminCustomerPage>(
    path,
    "Không thể tải danh sách khách hàng.",
  );

  const pageData = current && "data" in current ? current.data : null;

  const filteredItems = useMemo(() => {
    const items = pageData?.items ?? [];
    if (groupFilter === "all") return items;
    return items.filter((customer) => {
      const isVip = vipTierMeta(customer.vip_tier).tone === "vip";
      if (groupFilter === "vip") return isVip;
      if (groupFilter === "member") return !isVip;
      if (groupFilter === "high-spend") return (customer.total_spent_minor ?? 0) >= HIGH_SPEND_THRESHOLD;
      return (customer.order_count ?? 0) === 0;
    });
  }, [pageData, groupFilter]);

  const stats = useMemo(() => {
    const items = pageData?.items ?? [];
    const vipCount = items.filter((c) => vipTierMeta(c.vip_tier).tone === "vip").length;
    const totalSpend = items.reduce((s, c) => s + (c.total_spent_minor ?? 0), 0);
    const totalOrders = items.reduce((s, c) => s + (c.order_count ?? 0), 0);
    return { vipCount, totalSpend, totalOrders };
  }, [pageData]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery(input.trim());
    setPage(1);
  }

  function clearSearch() {
    setInput("");
    setQuery("");
    setGroupFilter("all");
    setPage(1);
  }

  const columns = useMemo<ColumnDef<AdminCustomerSummary, unknown>[]>(
    () => [
      {
        id: "name",
        accessorFn: (row) => customerDisplayName(row),
        header: "Khách hàng",
        cell: ({ row }) => {
          const customer = row.original;
          return (
            <div>
              <Link className={detailLink} href={`/admin/customers/${customer.id}`}>
                {customerDisplayName(customer)}
              </Link>
              <p className="mt-0.5 text-caption text-fg-muted break-all md:hidden">
                {customer.email || "—"}
              </p>
            </div>
          );
        },
      },
      {
        accessorKey: "email",
        header: "Email",
        meta: {
          headerClassName: "hidden md:table-cell",
          cellClassName: "hidden md:table-cell text-fg-muted break-all",
        },
        cell: ({ row }) => row.original.email || "—",
      },
      {
        accessorKey: "phone_number",
        header: "Số điện thoại",
        meta: {
          headerClassName: "hidden xl:table-cell",
          cellClassName: "hidden xl:table-cell tabular-nums text-fg-muted",
        },
        cell: ({ row }) => row.original.phone_number || "—",
      },
      {
        id: "group",
        accessorFn: (row) => customerGroupTag(row),
        header: "Nhóm khách",
        meta: { headerClassName: "hidden lg:table-cell", cellClassName: "hidden lg:table-cell" },
        cell: ({ row }) => (
          <span className="inline-flex rounded-md bg-bg-subtle px-2 py-0.5 text-caption font-medium text-fg ring-1 ring-border">
            {customerGroupTag(row.original)}
          </span>
        ),
      },
      {
        accessorKey: "order_count",
        header: "Số đơn",
        meta: {
          headerClassName: "hidden sm:table-cell text-right",
          cellClassName: "hidden sm:table-cell text-right tabular-nums text-fg-muted",
        },
        cell: ({ row }) => formatSafeCount(row.original.order_count),
      },
      {
        accessorKey: "total_spent_minor",
        header: "Chi tiêu hoàn tất",
        meta: {
          headerClassName: "text-right",
          cellClassName: "text-right font-semibold text-navy-900 tabular-nums whitespace-nowrap",
        },
        cell: ({ row }) => formatSafeVnd(row.original.total_spent_minor),
      },
      {
        id: "vip_tier",
        accessorFn: (row) => vipTierMeta(row.vip_tier).label,
        header: "Hạng VIP",
        cell: ({ row }) => <VipTierBadge tier={row.original.vip_tier} />,
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <AdminHeading
        eyebrow="Bán hàng & Khách"
        title="Khách hàng &amp; Nhóm VIP"
        description="Phân nhóm khách hàng theo hạng VIP và chi tiêu đơn hoàn tất, tra cứu lịch sử mua sắm và lưu ghi chú chăm sóc."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminKpiCard
          label="Tổng khách hàng"
          value={pageData ? countFormat.format(pageData.total) : "—"}
          icon={Users}
          tone="navy"
        />
        <AdminKpiCard
          label="Khách VIP (trang này)"
          value={pageData ? countFormat.format(stats.vipCount) : "—"}
          icon={Crown}
          tone="brand"
        />
        <AdminKpiCard
          label="Tổng đơn (trang này)"
          value={pageData ? countFormat.format(stats.totalOrders) : "—"}
          icon={ShoppingBag}
          tone="success"
        />
        <AdminKpiCard
          label="Tổng chi tiêu (trang này)"
          value={pageData ? formatVnd(stats.totalSpend) : "—"}
          icon={Wallet}
          tone="warning"
        />
      </div>

      {current && "error" in current ? <LoadError message={current.error} onRetry={retry} /> : null}

      <AdminDataTable
        ariaLabel="Danh sách khách hàng"
        data={filteredItems}
        columns={columns}
        loading={!current}
        showColumnToggle
        getRowId={(row) => String(row.id)}
        toolbar={
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label="Phân nhóm khách hàng" className="flex flex-wrap gap-1.5">
              {GROUP_FILTERS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={groupFilter === opt.value}
                  onClick={() => setGroupFilter(opt.value)}
                  className={cn(
                    "h-9 rounded-lg px-3 text-caption font-medium transition-colors",
                    groupFilter === opt.value
                      ? "bg-brand-600 text-white"
                      : "bg-navy-50 text-navy-700 hover:bg-navy-100",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <form role="search" className="flex w-full items-center gap-2 sm:w-auto" onSubmit={search}>
              <div className="relative min-w-0 flex-1 sm:w-64">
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
                  className={cn(storeInputClasses, "h-10 pl-9 pr-9 text-body-sm")}
                />
                {input ? (
                  <button
                    type="button"
                    aria-label="Xóa từ khóa tìm kiếm"
                    onClick={clearSearch}
                    className="absolute top-1/2 right-1 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-sm text-fg-muted hover:bg-bg-subtle hover:text-fg"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                ) : null}
              </div>
              <StoreButton type="submit" variant="secondary" size="sm" className="h-10">
                Tìm
              </StoreButton>
            </form>
          </div>
        }
        emptyState={
          <div className="grid justify-items-center gap-2 px-4 py-12 text-center">
            <Users aria-hidden className="size-8 text-fg-muted" />
            <p className="font-semibold text-navy-900">
              {groupFilter !== "all"
                ? "Không có khách hàng nào trong nhóm lọc này"
                : customerEmptyMessage(query)}
            </p>
            {groupFilter !== "all" || query ? (
              <StoreButton variant="secondary" onClick={clearSearch}>
                Xóa bộ lọc
              </StoreButton>
            ) : null}
          </div>
        }
        footer={
          pageData ? (
            <AdminPagination
              ariaLabel="Phân trang khách hàng"
              page={page}
              pageSize={pageSize}
              total={pageData.total}
              loading={!current}
              sizeOptions={[20, 50, 100]}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          ) : null
        }
      />
    </div>
  );
}

function CustomerOrders({ customerId }: { customerId: number }) {
  const [status, setStatus] = useState<OrderStatusFilter>("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const path = `${adminOrderListPath("", status, page, pageSize)}&customer_id=${customerId}`;
  const { current, retry } = useAdminData<AdminOrdersPage>(
    path,
    "Không thể tải đơn hàng của khách này.",
  );

  return (
    <section className={card} aria-labelledby="customer-orders">
      <div className="space-y-3 border-b border-border p-4">
        <h2 id="customer-orders" className="text-body font-semibold text-navy-900">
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
                  "inline-flex h-9 items-center rounded-lg px-3 text-caption font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
                  active
                    ? "bg-brand-600 text-white"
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
        <div className="p-4">
          <LoadError message={current.error} onRetry={retry} />
        </div>
      ) : (
        <>
          {current.data.items.length === 0 ? (
            <AdminEmpty>
              {status ? "Không có đơn hàng ở trạng thái này." : "Khách hàng này chưa có đơn hàng."}
            </AdminEmpty>
          ) : (
            <div className="overflow-x-auto">
              <table
                className="w-full border-collapse text-left text-body-sm"
                aria-label="Đơn hàng của khách"
              >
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
                      <tr
                        key={order.order_code}
                        className="min-h-11 transition-colors hover:bg-bg-subtle/60"
                      >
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
                              "inline-flex items-center rounded-full px-2.5 py-0.5 text-caption font-medium whitespace-nowrap",
                              ORDER_STATUS_TONE[meta.tone],
                            )}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="h-11 px-4 py-2.5 text-right font-semibold text-navy-900 tabular-nums whitespace-nowrap">
                          {formatVnd(order.total_minor)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <AdminPagination
            ariaLabel="Phân trang đơn của khách hàng"
            page={page}
            pageSize={pageSize}
            total={current.data.total}
            loading={false}
            sizeOptions={[20, 50, 100]}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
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
    <div className="space-y-5">
      <Link
        href="/admin/customers"
        className="inline-flex min-h-10 items-center gap-1.5 rounded-md text-body-sm font-medium text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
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
            eyebrow="Hồ sơ khách hàng"
            title={customerDisplayName(current.data)}
            description={`Mã khách hàng #${customerId} · Nhóm: ${customerGroupTag(current.data)} · Hạng VIP tính tự động từ đơn đã hoàn tất.`}
            action={<VipTierBadge tier={current.data.vip_tier} />}
          />
          <dl className={cn(card, "grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-5")}>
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

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
            <CustomerOrders customerId={customerId} />
            <AdminNotesPanel
              entity="customer"
              entityId={customerId}
              title="Ghi chú chăm sóc khách hàng"
              placeholder="VD: Khách thích dòng xe địa hình khung M, ưu tiên liên hệ qua điện thoại…"
              className="self-start"
            />
          </div>
        </>
      )}
    </div>
  );
}
