"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Boxes,
  Package,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  EmptyState,
  StoreBadge,
  StoreButton,
  StoreSkeleton,
} from "@/components/storefront";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxSearch,
  ComboboxTrigger,
} from "@/components/ui/combobox";
import { adminApi, ApiRequestError } from "@/lib/api";
import type { AdminBrand } from "@/lib/admin-brand";
import {
  analyticsPath,
  buildOrderStatusChartData,
  formatLowStockVariantLabel,
  recentOrderCustomerLabel,
  stockSummarySegments,
  type AdminDashboardAnalytics,
  type AdminDashboardInventorySummary,
  type AdminDashboardLowStockItem,
  type AdminDashboardRecentOrder,
  type AdminDashboardRevenuePoint,
  type AdminDashboardSummary,
} from "@/lib/admin-dashboard";
import { orderStatusMeta, type OrderStatusTone } from "@/lib/admin-order";
import { formatVnd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AdminDataTable } from "../layout/admin-data-table";
import { AdminHeading } from "../layout/admin-heading";

const panel = "min-w-0 rounded-[10px] border border-border/75 bg-bg shadow-[0_1px_2px_rgba(15,23,42,0.03)]";
const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600";

const numberFormat = new Intl.NumberFormat("vi-VN");
const compactNumberFormat = new Intl.NumberFormat("vi-VN", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const dateTimeFormat = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const STATUS_CHART_COLOR: Record<string, string> = {
  PENDING_PAYMENT: "var(--color-warning-600)",
  PAID: "var(--color-success-600)",
  PROCESSING: "var(--color-navy-700)",
  SHIPPING: "var(--color-info-600)",
  COMPLETED: "var(--color-navy-900)",
  CANCELLED: "var(--color-fg-muted)",
};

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

type AnalyticsState =
  | { status: "loading" }
  | { status: "unavailable"; message: string }
  | { status: "ready"; data: AdminDashboardAnalytics };

type FilterOption = { value: string; label: string };
type RevenuePeriod = "day" | "month" | "year";

const REVENUE_PERIODS: {
  value: RevenuePeriod;
  label: string;
  title: string;
  empty: string;
}[] = [
  { value: "day", label: "30 ngày", title: "Doanh thu 30 ngày gần đây", empty: "trong 30 ngày qua" },
  { value: "month", label: "12 tháng", title: "Doanh thu 12 tháng gần đây", empty: "trong 12 tháng qua" },
  { value: "year", label: "5 năm", title: "Doanh thu 5 năm gần đây", empty: "trong 5 năm qua" },
];

const ANALYTICS_WINDOWS = [
  { days: 7, label: "7 ngày" },
  { days: 30, label: "30 ngày" },
  { days: 90, label: "90 ngày" },
  { days: 365, label: "1 năm" },
] as const;

function formatBucketLabel(isoDate: string, period: RevenuePeriod, long = false): string {
  const [year, month, day] = isoDate.split("-");
  if (period === "year") return year;
  if (period === "month") return long ? `Tháng ${month}/${year}` : `${month}/${year.slice(2)}`;
  return long ? `${day}/${month}/${year}` : `${day}/${month}`;
}

function formatCreatedAt(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dateTimeFormat.format(date);
}

function FilterCombobox({
  label,
  allLabel,
  options,
  value,
  onValueChange,
  searchable = true,
  triggerClassName,
}: {
  label: string;
  allLabel?: string;
  options: FilterOption[];
  value: string;
  onValueChange: (value: string) => void;
  searchable?: boolean;
  triggerClassName?: string;
}) {
  const all: FilterOption = { value: "", label: allLabel ?? "" };
  const items = allLabel ? [all, ...options] : options;
  const selected = items.find((item) => item.value === value) ?? items[0] ?? all;

  return (
    <Combobox
      items={items}
      filteredItems={searchable ? undefined : items}
      value={selected}
      itemToStringLabel={(item: FilterOption) => item.label}
      isItemEqualToValue={(a: FilterOption, b: FilterOption) => a.value === b.value}
      onValueChange={(next: FilterOption | null) => onValueChange(next?.value ?? "")}
    >
      <ComboboxTrigger
        aria-label={`Lọc theo ${label.toLowerCase()}`}
        className={triggerClassName}
      >
        <span className="truncate">{selected.label}</span>
      </ComboboxTrigger>
      <ComboboxContent className="min-w-52">
        {searchable ? <ComboboxSearch placeholder={`Tìm ${label.toLowerCase()}…`} /> : null}
        <ComboboxEmpty>Không có kết quả</ComboboxEmpty>
        <ComboboxList>
          {(item: FilterOption) => (
            <ComboboxItem key={item.value} value={item}>
              {item.label}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

function RevenueAreaChart() {
  const [brands, setBrands] = useState<AdminBrand[]>([]);
  const [products, setProducts] = useState<{ id: number; name: string }[]>([]);
  const [brandId, setBrandId] = useState("");
  const [productId, setProductId] = useState("");
  const [period, setPeriod] = useState<RevenuePeriod>("day");
  const [revenue, setRevenue] = useState<
    | { key: string; status: "error" }
    | { key: string; status: "ready"; points: AdminDashboardRevenuePoint[] }
    | null
  >(null);
  const [lastPoints, setLastPoints] = useState<AdminDashboardRevenuePoint[] | null>(null);
  const filterKey = `${brandId}|${productId}|${period}`;

  useEffect(() => {
    const controller = new AbortController();
    adminApi
      .get<AdminBrand[]>("brands", { signal: controller.signal })
      .then(setBrands)
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page_size: "100" });
    if (brandId) params.set("brand_id", brandId);
    adminApi
      .get<{ items: { id: number; name: string }[] }>(`products?${params}`, {
        signal: controller.signal,
      })
      .then((page) => setProducts(page.items.map(({ id, name }) => ({ id, name }))))
      .catch(() => undefined);
    return () => controller.abort();
  }, [brandId]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ period });
    if (brandId) params.set("brand_id", brandId);
    if (productId) params.set("product_id", productId);
    const key = `${brandId}|${productId}|${period}`;
    adminApi
      .get<AdminDashboardRevenuePoint[]>(`dashboard/revenue?${params}`, {
        signal: controller.signal,
      })
      .then((next) => {
        if (!controller.signal.aborted) {
          setRevenue({ key, status: "ready", points: next });
          setLastPoints(next);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setRevenue({ key, status: "error" });
        }
      });
    return () => controller.abort();
  }, [brandId, productId, period]);

  const current = revenue && revenue.key === filterKey ? revenue : null;
  const busy = current === null;
  const failed = current?.status === "error";
  const points = current?.status === "ready" ? current.points : lastPoints;

  const periodMeta =
    REVENUE_PERIODS.find((item) => item.value === period) ?? REVENUE_PERIODS[0];
  const chartData = useMemo(
    () =>
      (points ?? []).map((pt) => ({
        ...pt,
        shortLabel: formatBucketLabel(pt.date, period),
        longLabel: formatBucketLabel(pt.date, period, true),
      })),
    [points, period],
  );
  const totalRevenue = useMemo(
    () => chartData.reduce((sum, pt) => sum + pt.revenue_minor, 0),
    [chartData],
  );
  const totalOrders = useMemo(
    () => chartData.reduce((sum, pt) => sum + pt.paid_orders, 0),
    [chartData],
  );

  return (
    <section className={cn(panel, "flex flex-col p-4 sm:p-5")}>
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4">
        <div>
          <h2 className="text-body font-semibold text-navy-900">{periodMeta.title}</h2>
          <p className="mt-0.5 text-caption text-fg-muted">
            Tổng:{" "}
            <strong className="shrink-0 whitespace-nowrap font-semibold text-navy-900 tabular-nums">
              {formatVnd(totalRevenue)}
            </strong>{" "}
            · {numberFormat.format(totalOrders)} đơn đã thanh toán
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FilterCombobox
            label="Khoảng thời gian"
            options={REVENUE_PERIODS.map(({ value, label }) => ({ value, label }))}
            value={period}
            onValueChange={(next) => setPeriod(next as RevenuePeriod)}
            searchable={false}
            triggerClassName="w-28"
          />
          <FilterCombobox
            label="Thương hiệu"
            allLabel="Tất cả thương hiệu"
            options={brands.map((brand) => ({ value: String(brand.id), label: brand.name }))}
            value={brandId}
            onValueChange={(next) => {
              setBrandId(next);
              setProductId("");
            }}
          />
          <FilterCombobox
            label="Sản phẩm"
            allLabel="Tất cả sản phẩm"
            options={products.map((product) => ({ value: String(product.id), label: product.name }))}
            value={productId}
            onValueChange={setProductId}
          />
        </div>
      </div>

      {points === null && busy ? (
        <StoreSkeleton className="h-72 w-full rounded-lg" />
      ) : failed ? (
        <p className="py-12 text-center text-body-sm text-danger-600">
          Không tải được dữ liệu doanh thu. Thử đổi bộ lọc hoặc tải lại trang.
        </p>
      ) : chartData.length === 0 ? (
        <p className="py-12 text-center text-body-sm text-fg-muted">
          Chưa có đơn đã thanh toán {periodMeta.empty}.
        </p>
      ) : (
        <div className={cn("h-72 w-full transition-opacity", busy && "opacity-60")}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 18, right: 12, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 4" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="shortLabel"
                tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
                minTickGap={20}
              />
              <YAxis
                domain={[0, (dataMax: number) => Math.max(1, Math.ceil(dataMax * 1.15))]}
                tickFormatter={(val: number) => compactNumberFormat.format(val)}
                tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
                width={54}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const pt = payload[0].payload as (typeof chartData)[number];
                  return (
                    <div className="rounded-lg border border-border bg-bg px-3 py-2 text-caption shadow-sm">
                      <p className="font-medium text-fg-muted">
                        {pt.longLabel} · {numberFormat.format(pt.paid_orders)} đơn
                      </p>
                      <p className="mt-0.5 text-body-sm font-bold text-brand-600 tabular-nums">
                        {formatVnd(pt.revenue_minor)}
                      </p>
                    </div>
                  );
                }}
              />
              <Area
                isAnimationActive={false}
                type="monotone"
                dataKey="revenue_minor"
                name="Doanh thu"
                stroke="var(--color-brand-600)"
                strokeWidth={2.5}
                fill="var(--color-brand-50)"
                activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--background)", fill: "var(--color-brand-600)" }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

function StockHealthCard({
  summary,
  items,
}: {
  summary: AdminDashboardInventorySummary;
  items: AdminDashboardLowStockItem[];
}) {
  const { total, groups } = stockSummarySegments(summary);
  const pieData = groups.filter((g) => g.count > 0);

  return (
    <section className={cn(panel, "flex flex-col p-4 sm:p-5")}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-body font-semibold text-navy-900">Tình trạng tồn kho</h2>
        <Link
          href="/admin/inventory"
          className={cn("inline-flex items-center gap-1 text-caption font-medium text-brand-600 hover:underline", focus)}
        >
          Mở kho <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-4">
        <div className="relative size-36 shrink-0">
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  isAnimationActive={false}
                  data={pieData}
                  dataKey="count"
                  nameKey="name"
                  innerRadius={44}
                  outerRadius={64}
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={`var(--color-${entry.color.slice(5)})`} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: unknown) => [
                    `${numberFormat.format(Number(value) || 0)} SKU`,
                    "Số lượng",
                  ]}
                  contentStyle={{
                    borderRadius: 8,
                    border: "1px solid var(--border)",
                    backgroundColor: "var(--background)",
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : null}
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div>
              <strong className="block text-xl font-bold text-navy-900 tabular-nums">
                {numberFormat.format(total)}
              </strong>
              <span className="text-[11px] text-fg-muted">Mã SKU</span>
            </div>
          </div>
        </div>

        <dl className="min-w-36 flex-1 space-y-2 text-caption">
          {groups.map(({ name, count, color }) => (
            <div key={name} className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-2 text-fg-muted">
                <span
                  aria-hidden
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: `var(--color-${color.slice(5)})` }}
                />
                {name}
              </dt>
              <dd className="shrink-0 whitespace-nowrap font-semibold text-navy-900 tabular-nums">
                {numberFormat.format(count)}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-4 flex flex-1 flex-col border-t border-border pt-3">
        <h3 className="text-caption font-semibold text-navy-900">Cảnh báo sắp hết / hết hàng</h3>
        {items.length > 0 ? (
          <ul className="mt-2 max-h-52 divide-y divide-border overflow-y-auto pr-1">
            {items.map((item) => (
              <li key={item.variant_id}>
                <Link
                  href={`/admin/inventory?product_id=${item.product_id}`}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-md px-1.5 py-2 text-caption hover:bg-bg-subtle",
                    focus,
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-fg">{item.product_name}</span>
                    <span className="block truncate text-[11px] text-fg-muted">
                      {formatLowStockVariantLabel(item)}
                    </span>
                  </span>
                  <StoreBadge
                    status={item.available_quantity > 0 ? "low-stock" : "needs-review"}
                    className="shrink-0 tabular-nums"
                  >
                    <span className="text-[11px]">
                      {item.available_quantity > 0
                        ? `Còn ${numberFormat.format(item.available_quantity)}`
                        : "Hết hàng"}
                    </span>
                  </StoreBadge>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-6 text-center text-caption text-fg-muted">
            Tất cả mã hàng đang bán đều còn trên 3 chiếc.
          </p>
        )}
      </div>
    </section>
  );
}

function AnalyticsPanels({
  days,
  onDaysChange,
  state,
}: {
  days: number;
  onDaysChange: (days: number) => void;
  state: AnalyticsState;
}) {
  const statusSlices =
    state.status === "ready" ? buildOrderStatusChartData(state.data.status_counts) : [];
  const totalStatusOrders = statusSlices.reduce((s, item) => s + item.count, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-navy-900">
            <BarChart3 aria-hidden className="size-5 text-brand-600" />
            Phân tích hiệu suất bán hàng
          </h2>
          <p className="text-caption text-fg-muted">
            Hoạt động bán hàng trong {days} ngày gần nhất.
          </p>
        </div>
        <div role="group" aria-label="Khoảng thời gian phân tích" className="inline-flex items-center gap-1 rounded-[8px] border border-border/80 bg-bg-subtle p-1">
          {ANALYTICS_WINDOWS.map((win) => (
            <button
              key={win.days}
              type="button"
              aria-pressed={days === win.days}
              onClick={() => onDaysChange(win.days)}
              className={cn(
                "h-7 rounded-[6px] px-3 text-caption font-medium transition-colors",
                days === win.days
                  ? "bg-bg text-navy-900 shadow-2xs"
                  : "text-fg-muted hover:text-fg",
              )}
            >
              {win.label}
            </button>
          ))}
        </div>
      </div>

      {state.status === "loading" ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <StoreSkeleton className="h-72 rounded-xl" />
          <StoreSkeleton className="h-72 rounded-xl" />
          <StoreSkeleton className="h-72 rounded-xl" />
        </div>
      ) : state.status === "unavailable" ? (
        <div className={cn(panel, "flex flex-wrap items-center justify-between gap-3 p-4 text-body-sm text-fg-muted")}>
          <span className="flex items-center gap-2">
            <AlertCircle aria-hidden className="size-4 text-warning-600" />
            {state.message}
          </span>
          <span className="rounded-full bg-warning-50 px-2.5 py-0.5 text-caption font-medium text-warning-600">
            Chưa có dữ liệu phân tích
          </span>
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-3">
          {/* Top Products BarChart */}
          <section className={cn(panel, "flex flex-col p-4 sm:p-5")}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-body font-semibold text-navy-900">Top sản phẩm bán chạy</h3>
                <p className="text-caption text-fg-muted">
                  Doanh thu kỳ: <strong className="text-navy-900 tabular-nums">{formatVnd(state.data.revenue_minor)}</strong> ({numberFormat.format(state.data.paid_orders)} đơn)
                </p>
              </div>
              <TrendingUp aria-hidden className="size-4 text-brand-600" />
            </div>

            {state.data.top_products.length === 0 ? (
              <p className="py-16 text-center text-caption text-fg-muted">
                Chưa có sản phẩm bán ra trong {days} ngày qua.
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={state.data.top_products.slice(0, 6)}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={118}
                      tick={{ fontSize: 12, fill: "var(--foreground)" }}
                      tickFormatter={(v: string) => (v.length > 18 ? `${v.slice(0, 17)}…` : v)}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val: unknown) => [
                        `${numberFormat.format(Number(val) || 0)} chiếc`,
                        "Đã bán",
                      ]}
                      contentStyle={{
                        borderRadius: 8,
                        border: "1px solid var(--border)",
                        backgroundColor: "var(--background)",
                        fontSize: 12,
                      }}
                    />
                    <Bar isAnimationActive={false} dataKey="quantity" fill="var(--color-brand-600)" radius={[0, 6, 6, 0]} barSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Order Status Distribution PieChart */}
          <section className={cn(panel, "flex flex-col p-4 sm:p-5")}>
            <div className="mb-3">
              <h3 className="text-body font-semibold text-navy-900">Phân bổ trạng thái đơn</h3>
              <p className="text-caption text-fg-muted">
                Tổng {numberFormat.format(totalStatusOrders)} đơn trong {days} ngày
              </p>
            </div>
            {statusSlices.length === 0 ? (
              <p className="py-16 text-center text-caption text-fg-muted">
                Chưa có đơn hàng trong khoảng thời gian này.
              </p>
            ) : (
              <div className="flex min-w-0 flex-1 flex-col items-center gap-4">
                <div className="h-44 w-44 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                  isAnimationActive={false}
                        data={statusSlices}
                        dataKey="count"
                        nameKey="label"
                        innerRadius={48}
                        outerRadius={78}
                        paddingAngle={2}
                        strokeWidth={0}
                      >
                        {statusSlices.map((slice) => (
                          <Cell key={slice.status} fill={STATUS_CHART_COLOR[slice.status] ?? "var(--color-navy-400)"} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: unknown, name: unknown) => [
                          `${numberFormat.format(Number(val) || 0)} đơn`,
                          String(name),
                        ]}
                        contentStyle={{
                          borderRadius: 8,
                          border: "1px solid var(--border)",
                          backgroundColor: "var(--background)",
                          fontSize: 12,
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <dl className="w-full min-w-0 space-y-2.5 text-caption">
                  {statusSlices.map((slice) => (
                    <div key={slice.status} className="flex items-center justify-between gap-2">
                      <dt className="flex items-center gap-2 text-fg-muted">
                        <span
                          aria-hidden
                          className="size-2.5 rounded-full"
                          style={{ backgroundColor: STATUS_CHART_COLOR[slice.status] ?? "var(--color-navy-400)" }}
                        />
                        {slice.label}
                      </dt>
                      <dd className="shrink-0 whitespace-nowrap font-semibold text-navy-900 tabular-nums">
                        {numberFormat.format(slice.count)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </section>

          {/* Top SKUs: Sold vs Available */}
          <section className={cn(panel, "flex flex-col p-4 sm:p-5")}>
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-body font-semibold text-navy-900">Top SKU bán chạy &amp; tồn kho</h3>
                <p className="text-caption text-fg-muted">So sánh số lượng đã bán với tồn khả dụng</p>
              </div>
              <div className="flex items-center gap-3 text-caption text-fg-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="size-2.5 rounded-xs bg-brand-600" />
                  Đã bán
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="size-2.5 rounded-xs bg-navy-700" />
                  Tồn khả dụng
                </span>
              </div>
            </div>
            {state.data.top_skus.length === 0 ? (
              <p className="py-16 text-center text-caption text-fg-muted">
                Chưa có dữ liệu SKU bán chạy.
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={state.data.top_skus.slice(0, 6)}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis
                      dataKey="sku"
                      interval={0}
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      tickFormatter={(s: string) => (s.length > 9 ? `${s.slice(0, 8)}…` : s)}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 8,
                        border: "1px solid var(--border)",
                        backgroundColor: "var(--background)",
                        fontSize: 12,
                      }}
                    />
                    <Bar isAnimationActive={false} dataKey="quantity" name="Đã bán" fill="var(--color-brand-600)" radius={[4, 4, 0, 0]} />
                    <Bar
                      isAnimationActive={false}
                      dataKey="available_quantity"
                      name="Tồn khả dụng"
                      fill="var(--color-navy-700)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export function AdminDashboard() {
  const [reloadTick, setReloadTick] = useState(0);
  const [analyticsDays, setAnalyticsDays] = useState(30);
  const [loadState, setLoadState] = useState<LoadState>({ status: "loading" });
  const [analyticsState, setAnalyticsState] = useState<AnalyticsState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoadState({ status: "loading" });
      try {
        const data = await adminApi.get<AdminDashboardSummary>("dashboard", {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) setLoadState({ status: "ready", data });
      } catch (cause) {
        if (!controller.signal.aborted) {
          setLoadState({
            status: "error",
            message:
              cause instanceof Error ? cause.message : "Không thể tải số liệu tổng quan.",
          });
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [reloadTick]);

  useEffect(() => {
    const controller = new AbortController();
    async function loadAnalytics() {
      setAnalyticsState({ status: "loading" });
      try {
        const data = await adminApi.get<AdminDashboardAnalytics>(analyticsPath(analyticsDays), {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) setAnalyticsState({ status: "ready", data });
      } catch (cause) {
        if (controller.signal.aborted) return;
        const msg =
          cause instanceof ApiRequestError && [404, 405, 501].includes(cause.status)
            ? "Endpoint GET /admin/dashboard/analytics chưa sẵn sàng trên máy chủ hiện tại."
            : cause instanceof Error
              ? cause.message
              : "Không tải được biểu đồ phân tích.";
        setAnalyticsState({ status: "unavailable", message: msg });
      }
    }
    void loadAnalytics();
    return () => controller.abort();
  }, [analyticsDays, reloadTick]);

  const data = loadState.status === "ready" ? loadState.data : null;

  const recentOrderColumns = useMemo<ColumnDef<AdminDashboardRecentOrder, unknown>[]>(
    () => [
      {
        accessorKey: "order_code",
        header: "Mã đơn",
        cell: ({ row }) => (
          <Link
            href={`/admin/orders/${encodeURIComponent(row.original.order_code)}`}
            className="inline-flex items-center gap-1 font-mono text-caption font-semibold text-brand-700 hover:underline"
          >
            {row.original.order_code}
            <ArrowUpRight aria-hidden className="size-3.5" />
          </Link>
        ),
      },
      {
        id: "customer",
        accessorFn: (row) => recentOrderCustomerLabel(row),
        header: "Khách hàng",
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-navy-900">{recentOrderCustomerLabel(row.original)}</p>
            {row.original.customer_email ? (
              <p className="text-caption text-fg-muted">{row.original.customer_email}</p>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: "created_at",
        header: "Thời gian",
        meta: { headerClassName: "hidden md:table-cell", cellClassName: "hidden md:table-cell text-caption text-fg-muted tabular-nums" },
        cell: ({ row }) => formatCreatedAt(row.original.created_at),
      },
      {
        accessorKey: "status",
        header: "Trạng thái",
        cell: ({ row }) => {
          const meta = orderStatusMeta(row.original.status);
          return (
            <span
              className={cn(
                "inline-flex h-6 items-center rounded-full px-2.5 text-caption font-medium whitespace-nowrap",
                STATUS_BADGE_CLASS[meta.tone],
              )}
            >
              {meta.label}
            </span>
          );
        },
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

  const metrics = data
    ? [
        {
          label: "Sản phẩm đang bán",
          value: numberFormat.format(data.active_products),
          sub: `${numberFormat.format(data.inventory_summary.total_skus)} SKU hoạt động`,
          href: "/admin/products",
          icon: Package,
          tint: "text-brand-600 dark:text-brand-400",
        },
        {
          label: "Còn bán trong kho",
          value: numberFormat.format(data.inventory_summary.total_available),
          sub: `${numberFormat.format(data.inventory_summary.low_stock_skus + data.inventory_summary.out_of_stock_skus)} SKU cần bổ sung`,
          href: "/admin/inventory",
          icon: Boxes,
          tint: "text-info-600",
        },
        {
          label: "Tổng đơn hàng",
          value: numberFormat.format(data.total_orders),
          sub: `${numberFormat.format(data.paid_orders)} đơn đã thanh toán`,
          href: "/admin/orders",
          icon: ShoppingBag,
          tint: "text-navy-400",
        },
        {
          label: "Doanh thu đã thu",
          value: formatVnd(data.revenue_minor),
          sub: "Chỉ tính đơn đã thanh toán",
          href: "/admin/orders",
          icon: Wallet,
          tint: "text-success-600",
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <AdminHeading
        eyebrow="Bảng điều khiển CycleGo"
        title="Tổng quan cửa hàng"
        description="Doanh thu, đơn hàng và tồn kho của cửa hàng."
        action={
          <>
            <Link
              href="/admin/ai"
              className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-border/80 bg-bg px-3.5 text-[13px] font-medium text-fg transition-colors hover:border-navy-200 hover:bg-bg-subtle"
            >
              <Sparkles aria-hidden className="size-3.5 text-brand-600" />
              Hỏi trợ lý AI
            </Link>
            <StoreButton
              variant="secondary"
              size="sm"
              className="h-9 rounded-[8px] border border-border/80 bg-bg px-3.5 text-[13px] font-medium text-fg hover:bg-bg-subtle"
              disabled={loadState.status === "loading"}
              onClick={() => setReloadTick((value) => value + 1)}
            >
              <RefreshCw aria-hidden className="size-3.5" />
              Làm mới
            </StoreButton>
          </>
        }
      />

      {loadState.status === "loading" ? (
        <div role="status" aria-live="polite" className="space-y-5">
          <span className="sr-only">Đang tải số liệu tổng quan…</span>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, idx) => (
              <StoreSkeleton key={idx} className="h-28 rounded-xl" />
            ))}
          </div>
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <StoreSkeleton className="h-80 rounded-xl" />
            <StoreSkeleton className="h-80 rounded-xl" />
          </div>
        </div>
      ) : null}

      {loadState.status === "error" ? (
        <div role="alert" className={cn(panel, "p-6")}>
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
          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {metrics.map(({ label, value, sub, href, icon: Icon, tint }) => (
              <Link
                key={label}
                href={href}
                className={cn(
                  panel,
                  "group flex flex-col justify-between px-4 py-3.5 transition-colors hover:border-navy-200 sm:px-5 sm:py-4",
                  focus,
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-normal text-fg-muted">{label}</span>
                  <Icon aria-hidden className={cn("size-4 shrink-0", tint)} />
                </div>
                <div className="mt-2">
                  <p className="overflow-x-auto whitespace-nowrap text-[22px] leading-7 font-semibold tracking-[-0.02em] text-navy-900 tabular-nums">
                    {value}
                  </p>
                  <p className="mt-1 text-[12px] font-normal text-fg-muted">{sub}</p>
                </div>
              </Link>
            ))}
          </div>

          {/* Revenue AreaChart + Stock Health Donut */}
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <RevenueAreaChart />
            <StockHealthCard summary={data.inventory_summary} items={data.low_stock_items} />
          </div>

          {/* Real Analytics Panels (GET /admin/dashboard/analytics?days=...) */}
          <AnalyticsPanels
            days={analyticsDays}
            onDaysChange={setAnalyticsDays}
            state={analyticsState}
          />

          {/* Recent Orders with TanStack Table */}
          <AdminDataTable
            ariaLabel="Đơn hàng gần đây"
            data={data.recent_orders}
            columns={recentOrderColumns}
            maxHeightClassName="max-h-96"
            getRowId={(row) => row.order_code}
            toolbar={
              <div className="flex w-full items-center justify-between gap-3">
                <div>
                  <h2 className="text-body font-semibold text-navy-900">Đơn hàng gần đây</h2>
                  <p className="text-caption text-fg-muted">
                    Các đơn mới nhất phát sinh trên cửa hàng.
                  </p>
                </div>
                <Link
                  href="/admin/orders"
                  className={cn(
                    "inline-flex items-center gap-1 text-body-sm font-medium text-brand-600 hover:underline",
                    focus,
                  )}
                >
                  Xem tất cả <ArrowRight aria-hidden className="size-4" />
                </Link>
              </div>
            }
            emptyState={
              <p className="px-4 py-10 text-center text-body-sm text-fg-muted">
                Chưa có đơn hàng nào.
              </p>
            }
          />
        </>
      ) : null}
    </div>
  );
}
