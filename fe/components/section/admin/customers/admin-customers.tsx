"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowLeft, Award, Crown, Search, Users, UsersRound, Wallet, X } from "lucide-react";
import { toast } from "sonner";
import { StoreButton, storeInputClasses } from "@/components/storefront";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { adminApi, ApiRequestError } from "@/lib/api";
import {
  assignCustomerGroup,
  listCustomerGroups,
  type AdminCustomerGroup,
} from "@/lib/api/admin-commerce";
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
import { AdminCustomerGroupsManager } from "./admin-customer-groups";
import { AdminVipTiersManager } from "./admin-vip-tiers";

type Result<T> = { path: string; attempt: number } & ({ data: T } | { error: string });
type CustomerSegmentFilter = "all" | "vip" | "member" | "high-spend" | "new";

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

const SEGMENT_FILTERS: Array<{ value: CustomerSegmentFilter; label: string }> = [
  { value: "all", label: "Tất cả" },
  { value: "vip", label: "Khách VIP" },
  { value: "member", label: "Thành viên thường" },
  { value: "high-spend", label: "Chi tiêu ≥ 10 triệu" },
  { value: "new", label: "Chưa có đơn" },
];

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

function useCustomerGroups() {
  const [groups, setGroups] = useState<AdminCustomerGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const items = await listCustomerGroups(controller.signal);
        if (!controller.signal.aborted) setGroups(items);
      } catch (cause) {
        if (controller.signal.aborted) return;
        setError(
          cause instanceof ApiRequestError && [404, 405, 501].includes(cause.status)
            ? "Endpoint /admin/customer-groups chưa sẵn sàng trên máy chủ hiện tại."
            : cause instanceof Error
              ? cause.message
              : "Không tải được danh sách nhóm khách hàng.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [tick]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { groups, loading, error, reload };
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
  const [segmentFilter, setSegmentFilter] = useState<CustomerSegmentFilter>("all");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [assigningId, setAssigningId] = useState<number | null>(null);
  const [groupOverrides, setGroupOverrides] = useState<Record<number, number | null>>({});

  const path = adminCustomerListPath(query, page, pageSize);
  const { current, retry } = useAdminData<AdminCustomerPage>(
    path,
    "Không thể tải danh sách khách hàng.",
  );
  const {
    groups,
    loading: loadingGroups,
    error: groupsError,
    reload: reloadGroups,
  } = useCustomerGroups();

  const pageData = current && "data" in current ? current.data : null;

  const effectiveItems = useMemo(() => {
    const items = pageData?.items ?? [];
    return items.map((customer) =>
      Object.hasOwn(groupOverrides, customer.id)
        ? { ...customer, group_id: groupOverrides[customer.id] }
        : customer,
    );
  }, [pageData, groupOverrides]);

  const filteredItems = useMemo(() => {
    return effectiveItems.filter((customer) => {
      const isVip = vipTierMeta(customer.vip_tier).tone === "vip";
      if (segmentFilter === "vip" && !isVip) return false;
      if (segmentFilter === "member" && isVip) return false;
      if (segmentFilter === "high-spend" && (customer.total_spent_minor ?? 0) < HIGH_SPEND_THRESHOLD) {
        return false;
      }
      if (segmentFilter === "new" && (customer.order_count ?? 0) !== 0) return false;

      if (groupFilter === "none" && customer.group_id != null) return false;
      if (groupFilter !== "all" && groupFilter !== "none") {
        if (String(customer.group_id ?? "") !== groupFilter) return false;
      }
      return true;
    });
  }, [effectiveItems, segmentFilter, groupFilter]);

  const stats = useMemo(() => {
    const vipCount = effectiveItems.filter((c) => vipTierMeta(c.vip_tier).tone === "vip").length;
    const totalSpend = effectiveItems.reduce((s, c) => s + (c.total_spent_minor ?? 0), 0);
    const totalOrders = effectiveItems.reduce((s, c) => s + (c.order_count ?? 0), 0);
    return { vipCount, totalSpend, totalOrders };
  }, [effectiveItems]);

  const handleAssignGroup = useCallback(
    async (customerId: number, rawGroupId: string) => {
      const nextGroupId = rawGroupId ? Number(rawGroupId) : null;
      setAssigningId(customerId);
      try {
        await assignCustomerGroup(customerId, nextGroupId);
        setGroupOverrides((prev) => ({ ...prev, [customerId]: nextGroupId }));
        toast.success(
          nextGroupId
            ? "Đã gán nhóm khách hàng thành công."
            : "Đã gỡ nhóm khách hàng.",
        );
      } catch (cause) {
        toast.error(cause instanceof Error ? cause.message : "Không thể cập nhật nhóm khách hàng.");
      } finally {
        setAssigningId(null);
      }
    },
    [],
  );

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery(input.trim());
    setPage(1);
  }

  function clearSearch() {
    setInput("");
    setQuery("");
    setSegmentFilter("all");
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
              <Link title={customerDisplayName(customer)} className={cn(detailLink, "block max-w-44 truncate")} href={`/admin/customers/${customer.id}`}>
                {customerDisplayName(customer)}
              </Link>
              <p title={customer.email || undefined} className="mt-0.5 max-w-44 truncate text-caption text-fg-muted md:hidden">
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
          cellClassName: "hidden md:table-cell text-fg-muted",
        },
        cell: ({ row }) => <span title={row.original.email || undefined} className="block max-w-44 truncate">{row.original.email || "—"}</span>,
      },
      {
        accessorKey: "phone_number",
        header: "Số điện thoại",
        meta: {
          headerClassName: "whitespace-nowrap",
          cellClassName: "whitespace-nowrap tabular-nums text-fg-muted",
        },
        cell: ({ row }) => row.original.phone_number || "—",
      },
      {
        id: "group_id",
        header: "Nhóm khách hàng",
        enableSorting: false,
        cell: ({ row }) => {
          const customer = row.original;
          return (
            <select
              aria-label={`Chọn nhóm cho ${customerDisplayName(customer)}`}
              value={customer.group_id ? String(customer.group_id) : ""}
              disabled={assigningId === customer.id || loadingGroups || Boolean(groupsError)}
              onChange={(e) => void handleAssignGroup(customer.id, e.target.value)}
              className="h-8 max-w-36 rounded-[8px] border border-border bg-bg px-2 text-caption text-fg focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-60"
            >
              <option value="">Chưa gán nhóm</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          );
        },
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
    [assigningId, groups, groupsError, handleAssignGroup, loadingGroups],
  );

  return (
    <div className="space-y-5">
      <AdminHeading
        eyebrow="Bán hàng & Khách"
        title="Khách hàng, Nhóm &amp; Hạng VIP"
        description="Tra cứu khách hàng, quản lý nhóm và hạng VIP."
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
          label="Số nhóm khách hàng"
          value={loadingGroups ? "—" : countFormat.format(groups.length)}
          icon={UsersRound}
          tone="success"
        />
        <AdminKpiCard
          label="Chi tiêu hoàn tất (trang này)"
          value={pageData ? formatVnd(stats.totalSpend) : "—"}
          hint={`${countFormat.format(stats.totalOrders)} đơn hàng`}
          icon={Wallet}
          tone="warning"
        />
      </div>

      <Tabs defaultValue="customers" className="w-full space-y-5">
        <TabsList className="group-data-horizontal/tabs:h-auto w-full flex-wrap justify-start gap-1 rounded-[10px] border border-border bg-bg p-1 sm:w-fit">
          <TabsTrigger value="customers" className="h-9 gap-2 rounded-[6px] px-3 text-caption font-medium sm:text-body-sm">
            <Users aria-hidden className="size-4" />
            Danh sách khách
          </TabsTrigger>
          <TabsTrigger value="groups" className="h-9 gap-2 rounded-[6px] px-3 text-caption font-medium sm:text-body-sm">
            <UsersRound aria-hidden className="size-4" />
            Nhóm khách hàng ({groups.length})
          </TabsTrigger>
          <TabsTrigger value="vip-tiers" className="h-9 gap-2 rounded-[6px] px-3 text-caption font-medium sm:text-body-sm">
            <Award aria-hidden className="size-4" />
            Hạng VIP
          </TabsTrigger>
        </TabsList>

        <TabsContent value="customers" className="space-y-4">
          {current && "error" in current ? (
            <LoadError message={current.error} onRetry={retry} />
          ) : null}

          <AdminDataTable
            ariaLabel="Danh sách khách hàng"
            data={filteredItems}
            columns={columns}
            loading={!current}
            showColumnToggle
            initialColumnVisibility={{ phone_number: false }}
            getRowId={(row) => String(row.id)}
            toolbar={
              <div className="flex w-full flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    role="group"
                    aria-label="Phân khúc khách hàng"
                    className="inline-flex flex-wrap items-center gap-1 rounded-[8px] border border-border/70 bg-bg-subtle p-1"
                  >
                    {SEGMENT_FILTERS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={segmentFilter === opt.value}
                        onClick={() => setSegmentFilter(opt.value)}
                        className={cn(
                          "h-7 rounded-[6px] px-2.5 text-caption font-medium transition-colors",
                          segmentFilter === opt.value
                            ? "bg-bg text-navy-900 shadow-2xs"
                            : "text-fg-muted hover:text-fg",
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {groups.length > 0 ? (
                    <select
                      aria-label="Lọc theo nhóm khách hàng"
                      value={groupFilter}
                      onChange={(e) => setGroupFilter(e.target.value)}
                      className="h-9 rounded-[8px] border border-border bg-bg px-2.5 text-caption text-fg focus-visible:outline-2 focus-visible:outline-brand-600"
                    >
                      <option value="all">Tất cả nhóm</option>
                      <option value="none">Chưa gán nhóm</option>
                      {groups.map((g) => (
                        <option key={g.id} value={String(g.id)}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>

                <form
                  role="search"
                  className="flex w-full items-center gap-2 sm:w-auto"
                  onSubmit={search}
                >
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
                      className={cn(storeInputClasses, "h-9 rounded-[8px] pl-9 pr-9 text-body-sm")}
                    />
                    {input ? (
                      <button
                        type="button"
                        aria-label="Xóa từ khóa tìm kiếm"
                        onClick={clearSearch}
                        className="absolute top-1/2 right-1 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-sm text-fg-muted hover:bg-bg-subtle hover:text-fg"
                      >
                        <X aria-hidden="true" className="size-4" />
                      </button>
                    ) : null}
                  </div>
                  <StoreButton type="submit" variant="secondary" size="sm" className="h-9 rounded-[8px]">
                    Tìm
                  </StoreButton>
                </form>
              </div>
            }
            emptyState={
              <div className="grid justify-items-center gap-2 px-4 py-12 text-center">
                <Users aria-hidden className="size-8 text-fg-muted" />
                <p className="font-semibold text-navy-900">
                  {segmentFilter !== "all" || groupFilter !== "all"
                    ? "Không có khách hàng nào trong nhóm lọc này"
                    : customerEmptyMessage(query)}
                </p>
                {segmentFilter !== "all" || groupFilter !== "all" || query ? (
                  <StoreButton variant="secondary" onClick={clearSearch}>
                    Xóa bộ lọc
                  </StoreButton>
                ) : null}
              </div>
            }
            footer={
              pageData && filteredItems.length > 0 ? (
                <AdminPagination
                  ariaLabel="Phân trang khách hàng"
                  page={page}
                  pageSize={pageSize}
                  total={
                    segmentFilter !== "all" || groupFilter !== "all"
                      ? filteredItems.length
                      : pageData.total
                  }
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
        </TabsContent>

        <TabsContent value="groups">
          <AdminCustomerGroupsManager
            groups={groups}
            loading={loadingGroups}
            error={groupsError}
            onReload={reloadGroups}
          />
        </TabsContent>

        <TabsContent value="vip-tiers">
          <AdminVipTiersManager />
        </TabsContent>
      </Tabs>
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
                        <td className="h-11 px-4 py-2.5 font-mono whitespace-nowrap">
                          <Link
                            className={cn(detailLink, "whitespace-nowrap")}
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
  const { groups, loading: loadingGroups, error: groupsError } = useCustomerGroups();
  const [groupOverride, setGroupOverride] = useState<number | null | undefined>(undefined);
  const [assigning, setAssigning] = useState(false);

  const detail = current && "data" in current ? current.data : null;
  const tierMeta = detail ? vipTierMeta(detail.vip_tier) : null;
  const activeGroupId = groupOverride !== undefined ? groupOverride : (detail?.group_id ?? null);

  async function handleAssign(rawVal: string) {
    const nextGroupId = rawVal ? Number(rawVal) : null;
    setAssigning(true);
    try {
      await assignCustomerGroup(customerId, nextGroupId);
      setGroupOverride(nextGroupId);
      toast.success(nextGroupId ? "Đã cập nhật nhóm khách hàng." : "Đã gỡ nhóm khách hàng.");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Không thể gán nhóm khách hàng.");
    } finally {
      setAssigning(false);
    }
  }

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
            description={`Mã khách hàng #${customerId} · Hạng VIP tính tự động từ tổng chi tiêu đơn đã hoàn tất.`}
            action={<VipTierBadge tier={current.data.vip_tier} />}
          />
          <dl className={cn(card, "grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3")}>
            <CustomerFact label="Email">
              <span title={current.data.email || undefined} className="block truncate">
                {current.data.email || "—"}
              </span>
            </CustomerFact>
            <CustomerFact label="Số điện thoại">
              <span className="tabular-nums">{current.data.phone_number || "—"}</span>
            </CustomerFact>
            <CustomerFact label="Nhóm khách hàng">
              <select
                aria-label="Gán nhóm khách hàng"
                value={activeGroupId ? String(activeGroupId) : ""}
                disabled={assigning || loadingGroups || Boolean(groupsError)}
                onChange={(e) => void handleAssign(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-bg px-2 text-caption font-medium text-fg focus-visible:outline-2 focus-visible:outline-brand-600"
              >
                <option value="">Chưa gán nhóm</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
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

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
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
