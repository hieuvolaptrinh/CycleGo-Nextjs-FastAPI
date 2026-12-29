"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminApi, ApiRequestError } from "@/lib/api";
import { adminOrderListPath, ORDER_STATUS_OPTIONS, orderStatusMeta, totalOrderPages, type OrderStatusFilter } from "@/lib/admin-order";
import { formatVnd } from "@/lib/format";
import type { AdminOrdersPage } from "@/lib/types";
import { AdminEmpty, AdminHeading } from "../layout/admin-heading";

type Customer = { id: number; full_name: string | null; email: string | null; phone_number: string | null };
type CustomerDetail = Customer & { order_count: number; total_spent_minor: number; vip_tier_code: string | null };
type CustomerPage = { items: Customer[]; page: number; page_size: number; total: number };

type Result<T> = { path: string; attempt: number } & ({ data: T } | { error: string });

const card = "overflow-hidden rounded-xl border border-navy-100 bg-white shadow-sm";
const tableHeader = "bg-navy-50 text-left text-sm text-navy-700 [&_th]:px-4 [&_th]:py-3";
const tableRow = "border-t border-navy-100 [&_td]:px-4 [&_td]:py-3";
const detailLink = "font-semibold text-brand-800 underline-offset-4 hover:underline focus-visible:underline";
const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" });

function useAdminData<T>(path: string, fallback: string) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void adminApi.get<T>(path, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]) }).then((data) => {
      if (!controller.signal.aborted) setResult({ path, attempt, data });
    }).catch((error) => {
      if (controller.signal.aborted) return;
      const message = error instanceof ApiRequestError && error.status === 404 ? "Không tìm thấy khách hàng." : fallback;
      setResult({ path, attempt, error: message });
    });
    return () => controller.abort();
  }, [attempt, fallback, path]);

  const current = result?.path === path && result.attempt === attempt ? result : null;
  return { current, retry: () => setAttempt((previous) => previous + 1) };
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="flex flex-wrap items-center gap-3 p-4"><p role="alert" className="text-sm text-danger-600">{message}</p><Button variant="outline" onClick={onRetry}>Thử lại</Button></div>;
}

function Pager({ page, pageSize, total, onChange }: { page: number; pageSize: number; total: number; onChange: (page: number) => void }) {
  const pages = totalOrderPages(total, pageSize);
  if (pages === 1) return null;
  return (
    <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 p-4 text-sm">
      <span>Trang {page} / {pages}</span>
      <div className="flex gap-2">
        <Button variant="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>Trang trước</Button>
        <Button variant="outline" disabled={page >= pages} onClick={() => onChange(page + 1)}>Trang sau</Button>
      </div>
    </nav>
  );
}

function CustomerName({ customer }: { customer: Customer }) {
  return customer.full_name?.trim() || `Khách hàng #${customer.id}`;
}

export function AdminCustomers() {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ page: String(page) });
  if (query) params.set("q", query);
  const { current, retry } = useAdminData<CustomerPage>(`customers?${params}`, "Không thể tải danh sách khách hàng.");

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery(input.trim());
    setPage(1);
  }

  return (
    <>
      <AdminHeading title="Khách hàng" description="Tìm khách hàng theo tên hoặc email và xem lịch sử đơn hàng của họ." />
      <div className={card}>
        <form className="flex flex-wrap items-end gap-3 p-4" onSubmit={search}>
          <label className="min-w-48 flex-1 text-sm font-medium sm:max-w-md">
            Tên hoặc email
            <Input value={input} maxLength={254} className="mt-1" onChange={(event) => setInput(event.target.value)} />
          </label>
          <Button type="submit"><Search aria-hidden="true" /> Tìm kiếm</Button>
          {query && <Button variant="outline" type="button" onClick={() => { setInput(""); setQuery(""); setPage(1); }}>Xóa tìm kiếm</Button>}
        </form>
        {!current ? <p role="status" className="p-4 text-sm">Đang tải khách hàng…</p>
          : "error" in current ? <LoadError message={current.error} onRetry={retry} />
          : current.data.items.length === 0 ? <><AdminEmpty>{query ? "Không tìm thấy khách hàng phù hợp." : "Chưa có khách hàng ở trang này."}</AdminEmpty><Pager page={page} pageSize={current.data.page_size} total={current.data.total} onChange={setPage} /></>
          : <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" aria-label="Danh sách khách hàng">
                <thead className={tableHeader}><tr><th scope="col">Tên khách hàng</th><th scope="col">Email</th><th scope="col">Số điện thoại</th></tr></thead>
                <tbody>{current.data.items.map((customer) => (
                  <tr key={customer.id} className={tableRow}>
                    <td><Link className={detailLink} href={`/admin/customers/${customer.id}`}><CustomerName customer={customer} /></Link></td>
                    <td className="break-all">{customer.email || "—"}</td><td>{customer.phone_number || "—"}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <Pager page={page} pageSize={current.data.page_size} total={current.data.total} onChange={setPage} />
          </>}
      </div>
    </>
  );
}

function CustomerOrders({ customerId }: { customerId: number }) {
  const [status, setStatus] = useState<OrderStatusFilter>("");
  const [page, setPage] = useState(1);
  const path = `${adminOrderListPath("", status, page)}&customer_id=${customerId}`;
  const { current, retry } = useAdminData<AdminOrdersPage>(path, "Không thể tải đơn hàng của khách này.");

  return (
    <section className={card} aria-labelledby="customer-orders">
      <div className="space-y-3 p-4">
        <h2 id="customer-orders" className="text-xl font-semibold">Đơn hàng</h2>
        <div role="group" aria-label="Lọc đơn theo trạng thái" className="flex flex-wrap gap-2">
          {ORDER_STATUS_OPTIONS.map((option) => (
            <Button key={option.value} size="sm" variant={status === option.value ? "default" : "outline"}
              aria-pressed={status === option.value} onClick={() => { setStatus(option.value); setPage(1); }}>
              {option.value ? option.label : "Tất cả"}
            </Button>
          ))}
        </div>
      </div>
      {!current ? <p role="status" className="p-4 text-sm">Đang tải đơn hàng…</p>
        : "error" in current ? <LoadError message={current.error} onRetry={retry} />
        : <>
          {current.data.items.length === 0 ? <AdminEmpty>{status ? "Không có đơn hàng ở trạng thái này." : "Khách hàng này chưa có đơn hàng."}</AdminEmpty>
            : <div className="overflow-x-auto">
              <table className="w-full text-sm" aria-label="Đơn hàng của khách">
                <thead className={tableHeader}><tr><th scope="col">Mã đơn</th><th scope="col">Ngày đặt</th><th scope="col">Trạng thái</th><th scope="col">Tổng tiền</th></tr></thead>
                <tbody>{current.data.items.map((order) => (
                  <tr key={order.order_code} className={tableRow}>
                    <td><Link className={detailLink} href={`/admin/orders/${encodeURIComponent(order.order_code)}`}>{order.order_code}</Link></td>
                    <td>{dateFormat.format(new Date(order.created_at))}</td>
                    <td>{orderStatusMeta(order.status).label}</td><td>{formatVnd(order.total_minor)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>}
          <Pager page={page} pageSize={current.data.page_size} total={current.data.total} onChange={setPage} />
        </>}
    </section>
  );
}

function CustomerFact({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0"><dt className="text-sm text-zinc-600">{label}</dt><dd className="mt-1 break-words font-semibold">{children}</dd></div>;
}

export function AdminCustomerDetails({ customerId }: { customerId: number }) {
  const { current, retry } = useAdminData<CustomerDetail>(`customers/${customerId}`, "Không thể tải thông tin khách hàng.");

  return (
    <>
      <Link href="/admin/customers" className={`${detailLink} mb-4 inline-flex items-center gap-2 text-sm`}><ArrowLeft aria-hidden="true" className="size-4" /> Danh sách khách hàng</Link>
      {!current ? <p role="status" className="text-sm">Đang tải thông tin khách hàng…</p>
        : "error" in current ? <LoadError message={current.error} onRetry={retry} />
        : <>
          <AdminHeading title={current.data.full_name?.trim() || `Khách hàng #${customerId}`} description={`Mã khách hàng #${customerId}`} />
          <dl className={`${card} mb-5 grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-4`}>
            <CustomerFact label="Email">{current.data.email || "—"}</CustomerFact>
            <CustomerFact label="Số điện thoại">{current.data.phone_number || "—"}</CustomerFact>
            <CustomerFact label="Tổng số đơn">{current.data.order_count}</CustomerFact>
            <CustomerFact label="Chi tiêu từ đơn hoàn tất">{formatVnd(current.data.total_spent_minor)}</CustomerFact>
            <CustomerFact label="Hạng VIP">{current.data.vip_tier_code ?? "Chưa đạt hạng"}</CustomerFact>
          </dl>
          <CustomerOrders customerId={customerId} />
        </>}
    </>
  );
}
