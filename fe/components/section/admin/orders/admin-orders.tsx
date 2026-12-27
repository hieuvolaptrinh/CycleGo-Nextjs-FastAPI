"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Search,
  ShoppingBag,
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
} from "@/lib/types";
import { AdminHeading } from "../layout/admin-heading";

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
  timeZone: "Asia/Ho_Chi_Minh",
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

function OrderHistory({ code }: { code: string }) {
  const [entries, setEntries] = useState<AdminOrderHistoryEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    adminApi.get<AdminOrderHistoryEntry[]>(`orders/${encodeURIComponent(code)}/history`, { signal })
      .then((result) => { if (!signal.aborted) setEntries(result); })
      .catch(() => { if (!signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [code, attempt]);

  return (
    <section className="min-w-0 rounded-xl border border-border bg-bg p-5" aria-label="Lịch sử xử lý">
      <h2 className="mb-3 text-h3 font-semibold text-fg">Lịch sử xử lý</h2>
      {failed ? (
        <p role="alert" className="text-body-sm">
          Chưa tải được lịch sử.
          <StoreButton variant="ghost" onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>Thử lại</StoreButton>
        </p>
      ) : !entries ? <p role="status">Đang tải lịch sử…</p> : !entries.length ? (
        <p className="text-body-sm text-fg-muted">Chưa có thay đổi từ quản trị viên.</p>
      ) : (
        <ol className="ml-1 space-y-4 border-l border-border text-body-sm">
          {entries.map((entry) => (
            <li key={entry.changed_at + entry.next_status} className="relative pl-4 wrap-anywhere">
              <span className="absolute top-1.5 -left-1 size-2 rounded-full bg-brand-600" aria-hidden />
              <p className="font-semibold">{orderStatusMeta(entry.previous_status).label} → {orderStatusMeta(entry.next_status).label}</p>
              <p className="mt-1 text-fg-muted">{entry.changed_by_name || "Quản trị viên"} #{entry.changed_by_user_id}</p>
              <time className="text-caption text-fg-muted" dateTime={entry.changed_at}>{formatOrderDate(entry.changed_at)}</time>
              {entry.reason && <p className="mt-2 whitespace-pre-wrap rounded-md bg-bg-subtle p-2">{entry.reason}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function CancelOrder({ code, updating, onCancel }: {
  code: string;
  updating: boolean;
  onCancel: (reason: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  if (!confirming) return (
    <StoreButton variant="danger" className="mt-4 w-full" disabled={updating} onClick={() => setConfirming(true)}>
      Hủy đơn
    </StoreButton>
  );
  return (
    <form className="mt-4 space-y-3 text-body-sm" onSubmit={(event) => {
      event.preventDefault();
      if (reason.trim()) onCancel(reason);
    }}>
      <p>Hủy đơn <strong>{code}</strong> và trả lại hàng đang giữ?</p>
      <label className="block">Lý do hủy (bắt buộc)
        <textarea value={reason} onChange={(event) => setReason(event.target.value)} required maxLength={500}
          rows={3} disabled={updating} className="mt-1 block w-full rounded-md border border-border p-2" />
      </label>
      <div className="flex flex-wrap gap-2">
        <StoreButton type="submit" variant="danger" loading={updating} disabled={!reason.trim()}>Xác nhận hủy</StoreButton>
        <StoreButton type="button" variant="ghost" disabled={updating} onClick={() => {
          setConfirming(false);
          setReason("");
        }}>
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
    : order ? paymentStatusMeta(order.payment_status) : null;

  async function changeStatus(reason?: string) {
    if (!order || submitting.current) return;
    const payload = reason !== undefined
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
        setUpdateError("Không thể thực hiện thao tác. Kiểm tra lại trạng thái đơn và thanh toán vừa cập nhật.");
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
    <>
      <Link
        href="/admin/orders"
        className={storeButtonVariants({ variant: "ghost", className: "-ml-2 mb-4" })}
      >
        <ArrowLeft aria-hidden className="size-4" /> Tất cả đơn hàng
      </Link>

      <AdminHeading
        title={order?.order_code ?? code}
        description={
          order
            ? `Đặt lúc ${formatOrderDate(order.created_at)}${order.completed_at ? ` · Hoàn tất ${formatOrderDate(order.completed_at)}` : ""}`
            : "Chi tiết đơn hàng và cập nhật trạng thái giao hàng."
        }
        action={order ? <OrderStatusBadge status={order.status} /> : undefined}
      />

      {notice && (
        <p role="status" className="mb-4 rounded-md bg-success-50 px-4 py-3 text-body-sm text-success-600">
          {notice}
        </p>
      )}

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
          <ShoppingBag aria-hidden className="mx-auto size-7 text-fg-muted" />
          <h2 className="mt-2 font-semibold text-fg">Không tìm thấy đơn hàng</h2>
          <p className="mt-1 text-body-sm text-fg-muted">
            Mã đơn {code} không tồn tại trong hệ thống.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
          <section
            aria-label="Sản phẩm trong đơn"
            className="overflow-hidden rounded-xl border border-border bg-bg"
          >
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-h3 font-semibold text-fg">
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
                    const options = [item.size_at_purchase, item.color_at_purchase]
                      .filter(Boolean)
                      .join(" · ");
                    return (
                      <tr key={`${item.variant_id}-${item.sku_at_purchase}`} className="min-h-11">
                        <th scope="row" className="px-5 py-3 text-left font-medium text-fg">
                          <div>{item.product_name_at_purchase}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-caption font-normal text-fg-muted">
                            <span className="font-mono">{item.sku_at_purchase}</span>
                            {options && <span>· {options}</span>}
                          </div>
                        </th>
                        <td className="px-4 py-3 text-right tabular-nums text-fg-muted">
                          {formatVnd(item.unit_price_minor)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-fg">
                          {item.quantity}
                        </td>
                        <td className="px-5 py-3 text-right font-medium tabular-nums text-fg">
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
              {order.discount_minor > 0 && (
                <div className="flex justify-between text-accent-600">
                  <dt>Giảm giá</dt>
                  <dd className="tabular-nums">−{formatVnd(order.discount_minor)}</dd>
                </div>
              )}
              <div className="flex justify-between text-fg-muted">
                <dt>Phí giao hàng</dt>
                <dd className="tabular-nums text-fg">{formatVnd(order.shipping_fee_minor)}</dd>
              </div>
              <div className="flex justify-between border-t border-border pt-2.5 text-price font-semibold text-fg">
                <dt>Tổng cộng</dt>
                <dd className="tabular-nums">{formatVnd(order.total_minor)}</dd>
              </div>
            </dl>
          </section>

          <div className="space-y-5 self-start">
            <section
              aria-label="Trạng thái giao hàng"
              className="rounded-xl border border-border bg-bg p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-h3 font-semibold text-fg">Trạng thái đơn</h2>
                <OrderStatusBadge status={order.status} />
              </div>

              {paymentMeta && (
                <div className="mt-3 flex items-center justify-between text-body-sm">
                  <span className="text-fg-muted">Thanh toán</span>
                  <span
                    className={`inline-flex h-6 items-center rounded-sm px-2 text-caption ${badgeToneClass[paymentMeta.tone]}`}
                  >
                    {paymentMeta.label}
                  </span>
                </div>
              )}

              {order.payment_needs_review && (
                <p role="alert" className="mt-3 rounded-md bg-amber-50 p-3 text-body-sm text-amber-900">
                  Thanh toán cần đối soát. Kiểm tra giao dịch trước khi xử lý đơn.
                </p>
              )}
              <dl className="mt-3 space-y-2 text-body-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-fg-muted">Giao hàng</dt>
                  <dd>{order.delivery_method === "express" ? "Giao nhanh" : "Giao thường"}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-fg-muted">Giữ hàng</dt>
                  <dd>{reservationLabel(order.reservation_status)}</dd>
                </div>
                {order.expires_at && <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-fg-muted">Hạn giữ hàng</dt>
                  <dd><time dateTime={order.expires_at}>{formatOrderDate(order.expires_at)}</time></dd>
                </div>}
              </dl>

              <ol className="mt-4 space-y-2 border-t border-border pt-4">
                {FULFILMENT_STEPS.map((step, index) => {
                  const completed = activeStep >= index;
                  const current = activeStep === index;
                  return (
                    <li
                      key={step.status}
                      className="flex items-center gap-2.5 text-body-sm"
                    >
                      <span
                        aria-hidden
                        className={`grid size-5 shrink-0 place-items-center rounded-full text-caption ${
                          completed
                            ? "bg-success-600 text-neutral-0"
                            : "border border-border bg-bg-subtle text-fg-muted"
                        }`}
                      >
                        {completed ? <Check className="size-3" /> : index + 1}
                      </span>
                      <span
                        className={
                          current
                            ? "font-semibold text-fg"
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

              {updateError && (
                <p
                  role="alert"
                  className="mt-4 rounded-md bg-danger-50 px-3 py-2 text-body-sm text-danger-600"
                >
                  {updateError}
                </p>
              )}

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
                <p className="mt-4 rounded-md bg-bg-subtle px-3 py-2 text-caption text-fg-muted">
                  {order.status.toUpperCase() === "PENDING_PAYMENT"
                    ? "Đơn đang chờ thanh toán. Chỉ có thể chuyển trạng thái giao sau khi đơn đã được thanh toán."
                    : order.status.toUpperCase() === "COMPLETED"
                      ? "Đơn hàng đã hoàn tất."
                      : "Đơn hàng đã đóng, không có bước chuyển tiếp."}
                </p>
              )}
              {order.can_cancel && (
                <CancelOrder key={order.order_code} code={order.order_code} updating={updating} onCancel={changeStatus} />
              )}
            </section>

            <OrderHistory key={order.order_code + order.status} code={order.order_code} />

            <section
              aria-label="Thông tin nhận hàng và khách hàng"
              className="rounded-xl border border-border bg-bg p-5"
            >
              <h2 className="text-h3 font-semibold text-fg">Giao hàng & khách</h2>
              <address className="mt-3 space-y-1 text-body-sm leading-relaxed text-fg not-italic">
                <p className="font-semibold">{order.recipient_name}</p>
                <p className="tabular-nums text-fg-muted">{order.recipient_phone}</p>
                <p className="text-fg-muted">{order.shipping_address_text}</p>
              </address>
              <div className="mt-4 border-t border-border pt-3 text-body-sm">
                <p className="text-caption text-fg-muted">Tài khoản đặt hàng</p>
                <p className="mt-0.5 font-medium text-fg">{orderCustomerName(order)}</p>
                {order.customer.email && (
                  <p className="break-all text-caption text-fg-muted">{order.customer.email}</p>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
