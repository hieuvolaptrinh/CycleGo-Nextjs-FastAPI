"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Search,
  ShoppingBag,
  Truck,
  Wallet,
} from "lucide-react";
import { StoreButton, storeButtonVariants } from "@/components/storefront/button";
import { adminApi, ApiRequestError } from "@/lib/api";
import {
  adminCancellationRequest,
  adminOrderListPath,
  FULFILMENT_STEPS,
  fulfilmentStepIndex,
  nextFulfilmentTransition,
  ORDER_STATUS_OPTIONS,
  orderCustomerName,
  orderEmptyMessage,
  orderStatusMeta,
  paymentStatusMeta,
  reservationLabel,
  totalOrderPages,
  type OrderStatusFilter,
  type OrderStatusTone,
} from "@/lib/admin-order";
import { formatVnd } from "@/lib/format";
import type {
  AdminOrderDetail as AdminOrderDetailData,
  AdminOrderHistoryEntry,
  AdminOrdersPage,
  AdminOrderStatusUpdateResponse,
  AdminOrderSummary,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { formatVariantOptionsLabel } from "@/lib/variant-options";
import { AdminDataTable } from "../layout/admin-data-table";
import { AdminHeading, AdminKpiCard } from "../layout/admin-heading";
import { AdminNotesPanel } from "../layout/admin-notes-panel";
import { AdminPagination } from "../layout/admin-pagination";

const badgeToneClass: Record<OrderStatusTone, string> = {
  warning: "bg-warning-50 text-warning-600",
  success: "bg-success-50 text-success-600",
  navy: "bg-navy-50 text-navy-700",
  info: "bg-navy-50 text-info-600",
  muted: "bg-neutral-100 text-fg-muted",
};

const orderDateFormat = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});

const countFormat = new Intl.NumberFormat("vi-VN");

function formatOrderDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : orderDateFormat.format(date);
}

function OrderStatusBadge({ status }: { status: string }) {
  const meta = orderStatusMeta(status);
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full px-2.5 text-caption font-medium whitespace-nowrap",
        badgeToneClass[meta.tone],
      )}
    >
      {meta.label}
    </span>
  );
}

type PaymentFilter = "all" | "paid" | "unpaid" | "issue";

export function AdminOrders() {
  const [searchInput, setSearchInput] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>("all");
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

  const [pageSize, setPageSize] = useState(20);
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
          adminOrderListPath(request.query, request.status, request.page, pageSize),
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
  }, [request, pageSize]);

  const visibleOrders = useMemo(() => {
    const items = data?.items ?? [];
    if (paymentFilter === "all") return items;
    return items.filter((order) => {
      const p = (order.payment_status ?? "").trim().toUpperCase();
      if (paymentFilter === "paid") return p === "PAID";
      if (paymentFilter === "unpaid") return p === "" || p === "UNPAID" || p === "PENDING";
      return p === "FAILED" || p === "EXPIRED" || p === "REFUNDED";
    });
  }, [data, paymentFilter]);

  const pageKpis = useMemo(() => {
    const items = data?.items ?? [];
    const paidCount = items.filter((o) => o.payment_status?.toUpperCase() === "PAID").length;
    const inFulfilment = items.filter((o) =>
      ["PAID", "PROCESSING", "SHIPPING"].includes(o.status.toUpperCase()),
    ).length;
    const pageRevenue = items
      .filter((o) => o.payment_status?.toUpperCase() === "PAID")
      .reduce((sum, o) => sum + o.total_minor, 0);
    return { paidCount, inFulfilment, pageRevenue };
  }, [data]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRequest((previous) => ({ ...previous, query: searchInput.trim(), page: 1 }));
  }

  function clearFilters() {
    setSearchInput("");
    setPaymentFilter("all");
    setRequest((previous) => ({ ...previous, query: "", status: "", page: 1 }));
  }

  const hasFilters = Boolean(request.query || request.status || paymentFilter !== "all");

  const columns = useMemo<ColumnDef<AdminOrderSummary, unknown>[]>(
    () => [
      {
        accessorKey: "order_code",
        header: "Mã đơn",
        cell: ({ row }) => (
          <div>
            <Link
              href={`/admin/orders/${encodeURIComponent(row.original.order_code)}`}
              className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-caption font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-brand-600"
            >
              {row.original.order_code}
              <ArrowUpRight aria-hidden className="size-3.5" />
            </Link>
            <p className="mt-0.5 text-caption text-fg-muted md:hidden">
              {formatOrderDate(row.original.created_at)}
            </p>
          </div>
        ),
      },
      {
        id: "customer",
        accessorFn: (row) => orderCustomerName(row),
        header: "Khách hàng",
        cell: ({ row }) => (
          <div>
            <p title={orderCustomerName(row.original)} className="max-w-52 truncate font-medium text-navy-900">{orderCustomerName(row.original)}</p>
            {row.original.customer.email ? (
              <p title={row.original.customer.email} className="max-w-52 truncate text-caption text-fg-muted">{row.original.customer.email}</p>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: "created_at",
        header: "Ngày đặt",
        meta: {
          headerClassName: "hidden md:table-cell",
          cellClassName: "hidden md:table-cell text-caption tabular-nums text-fg-muted",
        },
        cell: ({ row }) => formatOrderDate(row.original.created_at),
      },
      {
        accessorKey: "payment_status",
        header: "Thanh toán",
        meta: { headerClassName: "hidden lg:table-cell", cellClassName: "hidden lg:table-cell" },
        cell: ({ row }) => {
          const meta = paymentStatusMeta(row.original.payment_status);
          return (
            <span
              className={cn(
                "inline-flex h-6 items-center rounded-full px-2.5 text-caption font-medium whitespace-nowrap",
                badgeToneClass[meta.tone],
              )}
            >
              {meta.label}
            </span>
          );
        },
      },
      {
        accessorKey: "status",
        header: "Trạng thái",
        cell: ({ row }) => <OrderStatusBadge status={row.original.status} />,
      },
      {
        accessorKey: "total_minor",
        header: "Tổng tiền",
        meta: { headerClassName: "text-right", cellClassName: "text-right tabular-nums" },
        cell: ({ row }) => (
          <div>
            <p className="font-semibold text-navy-900">{formatVnd(row.original.total_minor)}</p>
            <p className="text-caption text-fg-muted">{row.original.item_count} món</p>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <AdminHeading
        eyebrow="Bán hàng & Khách"
        title="Đơn hàng"
        description="Lọc nhanh theo trạng thái xử lý, thanh toán, tra cứu mã đơn và quản lý tiến độ giao hàng."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminKpiCard
          label="Tổng đơn phù hợp"
          value={data ? countFormat.format(data.total) : "—"}
          icon={ShoppingBag}
          tone="brand"
        />
        <AdminKpiCard
          label="Cần xử lý / giao (trang này)"
          value={data ? countFormat.format(pageKpis.inFulfilment) : "—"}
          icon={Truck}
          tone="warning"
        />
        <AdminKpiCard
          label="Đã thanh toán (trang này)"
          value={data ? countFormat.format(pageKpis.paidCount) : "—"}
          icon={Check}
          tone="success"
        />
        <AdminKpiCard
          label="Giá trị đã thu (trang này)"
          value={data ? formatVnd(pageKpis.pageRevenue) : "—"}
          icon={Wallet}
          tone="navy"
        />
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl bg-danger-50 px-4 py-3 text-body-sm text-danger-600"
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
      ) : null}

      <AdminDataTable
        ariaLabel="Danh sách đơn hàng"
        data={visibleOrders}
        columns={columns}
        loading={loading}
        showColumnToggle
        getRowId={(row) => row.order_code}
        toolbar={
          <div className="flex w-full flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div
                role="group"
                aria-label="Lọc nhanh theo trạng thái đơn"
                className="inline-flex flex-wrap items-center gap-1 rounded-[8px] border border-border/70 bg-bg-subtle p-1"
              >
                {ORDER_STATUS_OPTIONS.map((option) => {
                  const selected = request.status === option.value;
                  return (
                    <button
                      key={option.value || "all"}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setRequest((previous) => ({
                          ...previous,
                          status: option.value,
                          page: 1,
                        }))
                      }
                      className={cn(
                        "h-7 rounded-[6px] px-2.5 text-caption font-medium transition-colors",
                        selected
                          ? "bg-bg text-navy-900 shadow-2xs"
                          : "text-fg-muted hover:text-fg",
                      )}
                    >
                      {option.value ? option.label : "Tất cả"}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Lọc trạng thái thanh toán"
                  value={paymentFilter}
                  onChange={(e) => setPaymentFilter(e.target.value as PaymentFilter)}
                  className="h-9 rounded-[8px] border border-border bg-bg px-2.5 text-caption text-fg focus-visible:outline-2 focus-visible:outline-brand-600"
                >
                  <option value="all">Mọi thanh toán</option>
                  <option value="paid">Đã thanh toán</option>
                  <option value="unpaid">Chưa thanh toán</option>
                  <option value="issue">Lỗi / Hết hạn / Hoàn tiền</option>
                </select>

                <form role="search" className="flex gap-2" onSubmit={handleSearch}>
                  <label className="relative min-w-0 sm:w-64">
                    <span className="sr-only">Tìm theo mã đơn, email hoặc tên khách</span>
                    <Search
                      aria-hidden
                      className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
                    />
                    <input
                      type="search"
                      maxLength={100}
                      placeholder="Mã đơn, email hoặc tên khách…"
                      value={searchInput}
                      onChange={(event) => setSearchInput(event.target.value)}
                      className="h-9 w-full rounded-[8px] border border-border bg-bg pl-9 pr-3 text-body-sm text-fg placeholder:text-fg-muted focus-visible:outline-2 focus-visible:outline-brand-600"
                    />
                  </label>
                  <StoreButton type="submit" variant="secondary" size="sm" className="h-9 rounded-[8px]">
                    Tìm
                  </StoreButton>
                </form>
              </div>
            </div>
          </div>
        }
        emptyState={
          <div className="grid justify-items-center gap-2 px-4 py-12 text-center">
            <ShoppingBag aria-hidden className="size-8 text-fg-muted" />
            <h3 className="font-semibold text-navy-900">
              {hasFilters ? "Không có đơn hàng phù hợp" : "Chưa có đơn hàng"}
            </h3>
            <p className="max-w-md text-body-sm text-fg-muted">
              {orderEmptyMessage(request.query, request.status)}
            </p>
            {hasFilters ? (
              <StoreButton variant="secondary" onClick={clearFilters}>
                Xóa bộ lọc
              </StoreButton>
            ) : null}
          </div>
        }
        footer={
          data ? (
            <AdminPagination
              ariaLabel="Phân trang đơn hàng"
              page={data.page}
              pageSize={pageSize}
              total={data.total}
              loading={loading}
              sizeOptions={[20, 50, 100]}
              onPageChange={(page) => setRequest((previous) => ({ ...previous, page }))}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setRequest((previous) => ({ ...previous, page: 1 }));
              }}
            />
          ) : null
        }
      />
    </div>
  );
}

function OrderHistory({ code }: { code: string }) {
  const [entries, setEntries] = useState<AdminOrderHistoryEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    adminApi
      .get<AdminOrderHistoryEntry[]>(`orders/${encodeURIComponent(code)}/history`, { signal })
      .then((result) => {
        if (!signal.aborted) setEntries(result);
      })
      .catch(() => {
        if (!signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [code, attempt]);

  return (
    <section
      className="min-w-0 rounded-xl border border-border bg-bg p-5"
      aria-label="Lịch sử xử lý"
    >
      <h2 className="mb-3 text-body font-semibold text-navy-900">Lịch sử xử lý</h2>
      {failed ? (
        <p role="alert" className="text-body-sm text-danger-600">
          Chưa tải được lịch sử.
          <StoreButton
            variant="ghost"
            size="sm"
            onClick={() => {
              setFailed(false);
              setAttempt(attempt + 1);
            }}
          >
            Thử lại
          </StoreButton>
        </p>
      ) : !entries ? (
        <p role="status" className="text-body-sm text-fg-muted">
          Đang tải lịch sử…
        </p>
      ) : !entries.length ? (
        <p className="text-body-sm text-fg-muted">Chưa có thay đổi từ quản trị viên.</p>
      ) : (
        <ol className="ml-1 space-y-4 border-l border-border text-body-sm">
          {entries.map((entry) => (
            <li key={entry.changed_at + entry.next_status} className="relative pl-4 wrap-anywhere">
              <span
                className="absolute top-1.5 -left-1 size-2 rounded-full bg-brand-600"
                aria-hidden
              />
              <p className="font-semibold text-navy-900">
                {orderStatusMeta(entry.previous_status).label} →{" "}
                {orderStatusMeta(entry.next_status).label}
              </p>
              <p className="mt-0.5 text-caption text-fg-muted">
                {entry.changed_by_name || "Quản trị viên"} #{entry.changed_by_user_id}
              </p>
              <time className="text-caption text-fg-muted" dateTime={entry.changed_at}>
                {formatOrderDate(entry.changed_at)}
              </time>
              {entry.reason ? (
                <p className="mt-2 whitespace-pre-wrap rounded-lg bg-bg-subtle p-2.5 text-caption">
                  {entry.reason}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function CancelOrder({
  code,
  updating,
  onCancel,
}: {
  code: string;
  updating: boolean;
  onCancel: (reason: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  if (!confirming) {
    return (
      <StoreButton
        variant="danger"
        className="mt-4 w-full"
        disabled={updating}
        onClick={() => setConfirming(true)}
      >
        Hủy đơn
      </StoreButton>
    );
  }
  return (
    <form
      className="mt-4 space-y-3 text-body-sm"
      onSubmit={(event) => {
        event.preventDefault();
        if (reason.trim()) onCancel(reason);
      }}
    >
      <p>
        Hủy đơn <strong>{code}</strong> và trả lại hàng đang giữ?
      </p>
      <label className="block">
        Lý do hủy (bắt buộc)
        <textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          maxLength={500}
          rows={3}
          disabled={updating}
          className="mt-1 block w-full rounded-lg border border-border bg-bg p-2.5 text-fg"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <StoreButton type="submit" variant="danger" loading={updating} disabled={!reason.trim()}>
          Xác nhận hủy
        </StoreButton>
        <StoreButton
          type="button"
          variant="ghost"
          disabled={updating}
          onClick={() => {
            setConfirming(false);
            setReason("");
          }}
        >
          Giữ đơn
        </StoreButton>
      </div>
    </form>
  );
}

export function AdminOrderDetail({ code }: { code: string }) {
  const [order, setOrder] = useState<AdminOrderDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const [updating, setUpdating] = useState(false);
  const submitting = useRef(false);
  const [updateError, setUpdateError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const result = await adminApi.get<AdminOrderDetailData>(
          `orders/${encodeURIComponent(code)}`,
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        setOrder(result);
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Không tải được chi tiết đơn hàng.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [code, attempt]);

  const nextTransition = order ? nextFulfilmentTransition(order.status) : null;
  const activeStep = order ? fulfilmentStepIndex(order.status) : -1;
  const paymentMeta = order?.payment_needs_review
    ? { label: "Cần đối soát", tone: "warning" as const }
    : order
      ? paymentStatusMeta(order.payment_status)
      : null;

  async function changeStatus(reason?: string) {
    if (!order || submitting.current) return;
    const payload =
      reason !== undefined
        ? adminCancellationRequest(order, reason)
        : nextTransition && { status: nextTransition.apiStatus };
    if (!payload) return;
    submitting.current = true;
    setUpdating(true);
    setUpdateError("");
    setNotice("");
    try {
      const updated = await adminApi.patch<AdminOrderStatusUpdateResponse>(
        `orders/${encodeURIComponent(order.order_code)}/status`,
        payload,
      );
      setNotice(`Đã chuyển trạng thái đơn sang “${orderStatusMeta(updated.status).label}”.`);
      setAttempt((value) => value + 1);
    } catch (cause) {
      if (cause instanceof ApiRequestError && cause.status === 409) {
        setUpdateError(
          "Không thể thực hiện thao tác. Kiểm tra lại trạng thái đơn và thanh toán vừa cập nhật.",
        );
        setAttempt((value) => value + 1);
        return;
      }
      setUpdateError(
        cause instanceof Error ? cause.message : "Không thể cập nhật trạng thái đơn hàng.",
      );
    } finally {
      submitting.current = false;
      setUpdating(false);
    }
  }

  return (
    <div className="space-y-4">
      <Link
        href="/admin/orders"
        className={storeButtonVariants({ variant: "ghost", className: "-ml-2" })}
      >
        <ArrowLeft aria-hidden className="size-4" /> Tất cả đơn hàng
      </Link>

      <AdminHeading
        eyebrow="Chi tiết đơn hàng"
        title={order?.order_code ?? code}
        description={
          order
            ? `Đặt lúc ${formatOrderDate(order.created_at)}${order.completed_at ? ` · Hoàn tất ${formatOrderDate(order.completed_at)}` : ""}`
            : "Chi tiết đơn hàng và cập nhật trạng thái giao hàng."
        }
        action={order ? <OrderStatusBadge status={order.status} /> : undefined}
      />

      {notice ? (
        <p role="status" className="rounded-xl bg-success-50 px-4 py-3 text-body-sm text-success-600">
          {notice}
        </p>
      ) : null}

      {loading ? (
        <div className="rounded-xl border border-border bg-bg p-6">
          <p role="status" className="text-body-sm text-fg-muted">
            Đang tải chi tiết đơn hàng…
          </p>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-danger-50 p-5 text-body-sm text-danger-600"
        >
          <span>{error}</span>
          <StoreButton
            variant="secondary"
            size="sm"
            onClick={() => setAttempt((value) => value + 1)}
          >
            Thử lại
          </StoreButton>
        </div>
      ) : !order ? (
        <div className="rounded-xl border border-border bg-bg px-6 py-12 text-center">
          <ShoppingBag aria-hidden className="mx-auto size-8 text-fg-muted" />
          <h2 className="mt-2 font-semibold text-navy-900">Không tìm thấy đơn hàng</h2>
          <p className="mt-1 text-body-sm text-fg-muted">
            Mã đơn {code} không tồn tại trong hệ thống.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            <section
              aria-label="Sản phẩm trong đơn"
              className="overflow-hidden rounded-xl border border-border bg-bg"
            >
              <div className="border-b border-border px-5 py-4">
                <h2 className="text-body font-semibold text-navy-900">
                  Sản phẩm ({order.item_count} món)
                </h2>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-body-sm">
                  <thead className="border-b border-border bg-bg-subtle text-caption text-fg-muted">
                    <tr>
                      <th scope="col" className="px-5 py-2.5">Sản phẩm</th>
                      <th scope="col" className="px-4 py-2.5 text-right">Đơn giá</th>
                      <th scope="col" className="px-4 py-2.5 text-right">SL</th>
                      <th scope="col" className="px-5 py-2.5 text-right">Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {order.items.map((item) => {
                      const options = formatVariantOptionsLabel(item, "");
                      return (
                        <tr key={`${item.variant_id}-${item.sku_at_purchase}`} className="min-h-11">
                          <th scope="row" className="px-5 py-3 text-left font-medium text-fg">
                            <div className="text-navy-900">{item.product_name_at_purchase}</div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-caption font-normal text-fg-muted">
                              <span className="font-mono">{item.sku_at_purchase}</span>
                              {options ? <span>· {options}</span> : null}
                            </div>
                          </th>
                          <td className="px-4 py-3 text-right tabular-nums text-fg-muted">
                            {formatVnd(item.unit_price_minor)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-fg">
                            {item.quantity}
                          </td>
                          <td className="px-5 py-3 text-right font-medium tabular-nums text-navy-900">
                            {formatVnd(item.line_subtotal_minor)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <dl className="space-y-2 border-t border-border bg-bg-subtle px-5 py-4 text-body-sm">
                <div className="flex justify-between text-fg-muted">
                  <dt>Tạm tính</dt>
                  <dd className="tabular-nums text-fg">{formatVnd(order.subtotal_minor)}</dd>
                </div>
                {order.discount_minor > 0 ? (
                  <div className="flex justify-between text-brand-700">
                    <dt>Giảm giá</dt>
                    <dd className="tabular-nums">−{formatVnd(order.discount_minor)}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between text-fg-muted">
                  <dt>Phí giao hàng</dt>
                  <dd className="tabular-nums text-fg">{formatVnd(order.shipping_fee_minor)}</dd>
                </div>
                <div className="flex justify-between border-t border-border pt-2.5 text-price font-semibold text-navy-900">
                  <dt>Tổng cộng</dt>
                  <dd className="tabular-nums">{formatVnd(order.total_minor)}</dd>
                </div>
              </dl>
            </section>

            {/* Internal Order Notes */}
            <AdminNotesPanel
              entity="order"
              entityId={order.order_code}
              title="Ghi chú xử lý đơn hàng"
              placeholder="VD: Khách hẹn giao sau 17h, đã gọi xác nhận kích cỡ khung…"
            />
          </div>

          <div className="space-y-5 self-start">
            <section
              aria-label="Trạng thái giao hàng"
              className="rounded-xl border border-border bg-bg p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-body font-semibold text-navy-900">Trạng thái đơn</h2>
                <OrderStatusBadge status={order.status} />
              </div>

              {paymentMeta ? (
                <div className="mt-3 flex items-center justify-between text-body-sm">
                  <span className="text-fg-muted">Thanh toán</span>
                  <span
                    className={cn(
                      "inline-flex h-6 items-center rounded-full px-2.5 text-caption font-medium",
                      badgeToneClass[paymentMeta.tone],
                    )}
                  >
                    {paymentMeta.label}
                  </span>
                </div>
              ) : null}

              {order.payment_needs_review ? (
                <p
                  role="alert"
                  className="mt-3 rounded-lg bg-warning-50 p-3 text-body-sm text-warning-600"
                >
                  Thanh toán cần đối soát. Kiểm tra giao dịch trước khi xử lý đơn.
                </p>
              ) : null}
              <dl className="mt-3 space-y-2 text-body-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-fg-muted">Giao hàng</dt>
                  <dd>{order.delivery_method === "express" ? "Giao nhanh" : "Giao thường"}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-fg-muted">Giữ hàng</dt>
                  <dd>{reservationLabel(order.reservation_status)}</dd>
                </div>
                {order.expires_at ? (
                  <div className="flex flex-wrap justify-between gap-2">
                    <dt className="text-fg-muted">Hạn giữ hàng</dt>
                    <dd>
                      <time dateTime={order.expires_at}>{formatOrderDate(order.expires_at)}</time>
                    </dd>
                  </div>
                ) : null}
              </dl>

              <ol className="mt-4 space-y-2 border-t border-border pt-4">
                {FULFILMENT_STEPS.map((step, index) => {
                  const completed = activeStep >= index;
                  const current = activeStep === index;
                  return (
                    <li key={step.status} className="flex items-center gap-2.5 text-body-sm">
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-5 shrink-0 place-items-center rounded-full text-caption",
                          completed
                            ? "bg-success-600 text-white"
                            : "border border-border bg-bg-subtle text-fg-muted",
                        )}
                      >
                        {completed ? <Check className="size-3" /> : index + 1}
                      </span>
                      <span
                        className={
                          current
                            ? "font-semibold text-navy-900"
                            : completed
                              ? "text-fg"
                              : "text-fg-muted"
                        }
                      >
                        {step.label}
                      </span>
                    </li>
                  );
                })}
              </ol>

              {updateError ? (
                <p
                  role="alert"
                  className="mt-4 rounded-lg bg-danger-50 px-3 py-2 text-body-sm text-danger-600"
                >
                  {updateError}
                </p>
              ) : null}

              {nextTransition ? (
                <div className="mt-5">
                  <StoreButton
                    className="w-full"
                    loading={updating}
                    onClick={() => void changeStatus()}
                  >
                    {nextTransition.actionLabel}
                  </StoreButton>
                </div>
              ) : (
                <p className="mt-4 rounded-lg bg-bg-subtle px-3 py-2 text-caption text-fg-muted">
                  {order.status.toUpperCase() === "PENDING_PAYMENT"
                    ? "Đơn đang chờ thanh toán. Chỉ có thể chuyển trạng thái giao sau khi đơn đã được thanh toán."
                    : order.status.toUpperCase() === "COMPLETED"
                      ? "Đơn hàng đã hoàn tất."
                      : "Đơn hàng đã đóng, không có bước chuyển tiếp."}
                </p>
              )}
              {order.can_cancel ? (
                <CancelOrder
                  key={order.order_code}
                  code={order.order_code}
                  updating={updating}
                  onCancel={changeStatus}
                />
              ) : null}
            </section>

            <OrderHistory key={order.order_code + order.status} code={order.order_code} />

            <section
              aria-label="Thông tin nhận hàng và khách hàng"
              className="rounded-xl border border-border bg-bg p-5"
            >
              <h2 className="text-body font-semibold text-navy-900">Giao hàng &amp; khách</h2>
              <address className="mt-3 space-y-1 text-body-sm leading-relaxed text-fg not-italic">
                <p className="font-semibold text-navy-900">{order.recipient_name}</p>
                <p className="tabular-nums text-fg-muted">{order.recipient_phone}</p>
                <p className="text-fg-muted">{order.shipping_address_text}</p>
              </address>
              <div className="mt-4 border-t border-border pt-3 text-body-sm">
                <p className="text-caption text-fg-muted">Tài khoản đặt hàng</p>
                <Link
                  href={`/admin/customers/${order.customer.id}`}
                  className="mt-0.5 inline-block font-medium text-brand-700 hover:underline"
                >
                  {orderCustomerName(order)}
                </Link>
                {order.customer.email ? (
                  <p className="break-all text-caption text-fg-muted">{order.customer.email}</p>
                ) : null}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
