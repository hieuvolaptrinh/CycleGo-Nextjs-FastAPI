"use client";

import { useEffect, useState } from "react";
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
import { adminApi } from "@/lib/api";
import type { AdminBrand } from "@/lib/admin-brand";
import {
  formatLowStockVariantLabel,
  recentOrderCustomerLabel,
  stockSummarySegments,
  type AdminDashboardInventorySummary,
  type AdminDashboardLowStockItem,
  type AdminDashboardRevenuePoint,
  type AdminDashboardSummary,
} from "@/lib/admin-dashboard";
import { orderStatusMeta, type OrderStatusTone } from "@/lib/admin-order";
import { formatVnd } from "@/lib/format";
import { cn } from "@/lib/utils";

const panel = "min-w-0 rounded-lg border border-navy-100 bg-bg";
const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600";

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

function SectionLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md font-medium text-navy-600 hover:text-brand-900",
        focus,
      )}
    >
      <span className="text-body-sm">{children}</span>{" "}
      <ArrowRight aria-hidden className="size-4" />
    </Link>
  );
}

function StockSummary({
  summary,
  items,
}: {
  summary: AdminDashboardInventorySummary;
  items: AdminDashboardLowStockItem[];
}) {
  const { total, groups } = stockSummarySegments(summary);

  return (
    <section className={cn(panel, "flex flex-col p-4")}>
      <h2 className="text-body font-semibold text-navy-900">Tình trạng kho</h2>
      <div className="flex items-center justify-center gap-4">
        <div className="relative grid size-28 shrink-0 place-items-center">
          <svg
            aria-hidden
            viewBox="0 0 100 100"
            className="absolute inset-0 -rotate-90 fill-none"
            strokeWidth="11"
          >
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
          <p className="text-center text-[11px] text-fg-muted">
            <strong className="block text-h3 text-navy-900 tabular-nums">
              {numberFormat.format(total)}
            </strong>
            Mã SKU
          </p>
        </div>
        <dl className="w-40 shrink-0 space-y-1.5 text-[12px]">
          {groups.map(({ name, count, color }) => (
            <div key={name} className="flex justify-between gap-2">
              <dt className="flex items-center gap-2">
                <span
                  aria-hidden
                  className={cn("size-2 rounded-full bg-current", color)}
                />{" "}
                {name}
              </dt>
              <dd className="font-semibold tabular-nums">
                {numberFormat.format(count)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="mt-4 flex min-h-32 flex-1 flex-col border-t border-navy-100 pt-3">
        <h3 className="text-[12px] font-semibold text-navy-900">
          Sắp hết / hết hàng
        </h3>
        {items.length ? (
          <div className="relative mt-2 flex-1">
            <ul className="absolute inset-0 divide-y divide-navy-100 overflow-y-auto">
            {items.map((item) => (
              <li key={item.variant_id}>
                <Link
                  href={`/admin/inventory?product_id=${item.product_id}`}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-sm py-1.5 text-[12px] hover:bg-bg-subtle/60",
                    focus,
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-fg">
                      {item.product_name}
                    </span>
                    <span className="block truncate text-[11px] text-fg-muted">
                      {formatLowStockVariantLabel(item)}
                    </span>
                  </span>
                  <StoreBadge
                    status={
                      item.available_quantity > 0 ? "low-stock" : "needs-review"
                    }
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
          </div>
        ) : (
          <p className="py-4 text-[12px] text-fg-muted">
            Tất cả mã hàng đang bán đều còn trên 3 chiếc.
          </p>
        )}
      </div>
    </section>
  );
}

const compactNumberFormat = new Intl.NumberFormat("vi-VN", {
  notation: "compact",
  maximumFractionDigits: 1,
});

type FilterOption = { value: string; label: string };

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
  const selected =
    items.find((item) => item.value === value) ?? items[0] ?? all;

  return (
    <Combobox
      items={items}
      value={selected}
      itemToStringLabel={(item: FilterOption) => item.label}
      isItemEqualToValue={(a: FilterOption, b: FilterOption) =>
        a.value === b.value
      }
      onValueChange={(next: FilterOption | null) =>
        onValueChange(next?.value ?? "")
      }
    >
      <ComboboxTrigger
        aria-label={`Lọc theo ${label.toLowerCase()}`}
        className={triggerClassName}
      >
        <span className="truncate">{selected.label}</span>
      </ComboboxTrigger>
      <ComboboxContent className="min-w-52">
        {searchable && (
          <ComboboxSearch placeholder={`Tìm ${label.toLowerCase()}…`} />
        )}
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

type RevenueResult =
  | { key: string; status: "error" }
  | { key: string; status: "ready"; points: AdminDashboardRevenuePoint[] };

type ProductOption = { id: number; name: string };

type RevenuePeriod = "day" | "month" | "year";

const REVENUE_PERIODS: {
  value: RevenuePeriod;
  label: string;
  title: string;
  empty: string;
}[] = [
  {
    value: "day",
    label: "30 ngày",
    title: "Doanh thu 30 ngày gần đây",
    empty: "trong 30 ngày qua",
  },
  {
    value: "month",
    label: "12 tháng",
    title: "Doanh thu 12 tháng gần đây",
    empty: "trong 12 tháng qua",
  },
  {
    value: "year",
    label: "5 năm",
    title: "Doanh thu 5 năm gần đây",
    empty: "trong 5 năm qua",
  },
];

function RevenueChart() {
  const [brands, setBrands] = useState<AdminBrand[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [brandId, setBrandId] = useState("");
  const [productId, setProductId] = useState("");
  const [revenue, setRevenue] = useState<RevenueResult | null>(null);
  const [lastPoints, setLastPoints] = useState<
    AdminDashboardRevenuePoint[] | null
  >(null);
  const [period, setPeriod] = useState<RevenuePeriod>("day");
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
      .get<{ items: { id: number; name: string }[] }>(
        `products?${params.toString()}`,
        {
          signal: controller.signal,
        },
      )
      .then((page) =>
        setProducts(page.items.map(({ id, name }) => ({ id, name }))),
      )
      .catch(() => undefined);
    return () => controller.abort();
  }, [brandId]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (brandId) params.set("brand_id", brandId);
    if (productId) params.set("product_id", productId);
    params.set("period", period);
    const query = params.toString();
    const key = `${brandId}|${productId}|${period}`;
    adminApi
      .get<AdminDashboardRevenuePoint[]>(
        `dashboard/revenue${query ? `?${query}` : ""}`,
        {
          signal: controller.signal,
        },
      )
      .then((points) => {
        setRevenue({ key, status: "ready", points });
        setLastPoints(points);
      })
      .catch(() => {
        if (!controller.signal.aborted) setRevenue({ key, status: "error" });
      });
    return () => controller.abort();
  }, [brandId, productId, period]);

  const current = revenue && revenue.key === filterKey ? revenue : null;
  const busy = current === null;
  // Keep the previous series on screen while a new filter loads, so the card does not collapse and jump.
  const status =
    current?.status === "error" ? "error" : lastPoints ? "ready" : "loading";
  const points =
    current?.status === "ready" ? current.points : (lastPoints ?? []);

  return (
    <RevenueChartView
      points={points}
      period={period}
      status={status}
      busy={busy}
      controls={
        <>
          <FilterCombobox
            label="Khoảng thời gian"
            options={REVENUE_PERIODS.map(({ value, label }) => ({
              value,
              label,
            }))}
            value={period}
            onValueChange={(next) => setPeriod(next as RevenuePeriod)}
            searchable={false}
            triggerClassName="w-28"
          />
          <FilterCombobox
            label="Thương hiệu"
            allLabel="Tất cả thương hiệu"
            options={brands.map((brand) => ({
              value: String(brand.id),
              label: brand.name,
            }))}
            value={brandId}
            onValueChange={(next) => {
              setBrandId(next);
              setProductId("");
            }}
          />
          <FilterCombobox
            label="Sản phẩm"
            allLabel="Tất cả sản phẩm"
            options={products.map((product) => ({
              value: String(product.id),
              label: product.name,
            }))}
            value={productId}
            onValueChange={setProductId}
          />
        </>
      }
    />
  );
}

function RevenueChartView({
  points,
  period,
  status,
  busy,
  controls,
}: {
  points: AdminDashboardRevenuePoint[];
  period: RevenuePeriod;
  status: "loading" | "error" | "ready";
  busy: boolean;
  controls: React.ReactNode;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const width = 640;
  const height = 240;
  const padLeft = 56;
  const padRight = 12;
  const padTop = 16;
  const padBottom = 28;
  const innerWidth = width - padLeft - padRight;
  const innerHeight = height - padTop - padBottom;
  const last = points.length - 1;
  const max = Math.max(1, ...points.map((point) => point.revenue_minor));
  const total = points.reduce((sum, point) => sum + point.revenue_minor, 0);
  const x = (index: number) =>
    padLeft + (last <= 0 ? 0 : (index / last) * innerWidth);
  const y = (value: number) =>
    padTop + innerHeight - (value / max) * innerHeight;
  const line = points
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"}${x(index).toFixed(1)} ${y(point.revenue_minor).toFixed(1)}`,
    )
    .join(" ");
  const baseline = padTop + innerHeight;
  const area = points.length
    ? `${line} L${x(last).toFixed(1)} ${baseline} L${x(0).toFixed(1)} ${baseline} Z`
    : "";
  const ticks = [0, max / 2, max];
  const labelEvery = period === "day" ? 5 : 1;
  const labelIndexes = points
    .flatMap((_, index) =>
      index % labelEvery === 0 || index === last ? [index] : [],
    )
    .filter(
      (index) => index === last || last - index >= (period === "day" ? 3 : 0),
    );
  const periodMeta =
    REVENUE_PERIODS.find((item) => item.value === period) ?? REVENUE_PERIODS[0];

  return (
    <section
      className={cn(
        panel,
        "flex min-w-0 flex-col px-4 pt-3 pb-4 sm:px-6 sm:pt-4",
      )}
    >
      <div className="flex flex-col gap-3 pb-3">
        <div>
          <h2 className="whitespace-nowrap text-h3 text-navy-900">
            {periodMeta.title}
          </h2>
          <p className="text-caption text-fg-muted">
            Tổng:{" "}
            <span className="font-semibold text-navy-900 tabular-nums">
              {formatVnd(total)}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">{controls}</div>
      </div>
      {status === "loading" ? (
        <StoreSkeleton className="mt-2 h-60 w-full" />
      ) : status === "error" ? (
        <p className="py-8 text-body-sm text-danger-600">
          Không tải được doanh thu. Thử đổi bộ lọc hoặc tải lại trang.
        </p>
      ) : points.length ? (
        <svg
          role="img"
          aria-busy={busy}
          aria-label={`Biểu đồ doanh thu ${periodMeta.title.toLowerCase()}, tổng ${formatVnd(total)}`}
          viewBox={`0 0 ${width} ${height}`}
          onPointerLeave={() => setHovered(null)}
          className={cn(
            "mt-2 h-auto w-full overflow-visible transition-opacity duration-150",
            busy && "opacity-60",
          )}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y(tick)}
                y2={y(tick)}
                className="stroke-navy-100"
                strokeDasharray="3 4"
              />
              <text
                x={padLeft - 8}
                y={y(tick)}
                dy="0.32em"
                textAnchor="end"
                className="fill-fg-muted text-[10px]"
              >
                {compactNumberFormat.format(tick)}
              </text>
            </g>
          ))}
          <path d={area} className="fill-brand-100/60" />
          <path
            d={line}
            className="fill-none stroke-brand-600"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {points.map((point, index) => (
            <circle
              key={point.date}
              cx={x(index)}
              cy={y(point.revenue_minor)}
              r={hovered === index ? 5 : 3}
              className="fill-brand-600 stroke-neutral-0 transition-[r] duration-100"
              strokeWidth={hovered === index ? 2 : 0}
            />
          ))}
          {labelIndexes.map((index) => (
            <text
              key={index}
              x={x(index)}
              y={height - 8}
              textAnchor="middle"
              className="fill-fg-muted text-[10px]"
            >
              {formatBucketLabel(points[index].date, period)}
            </text>
          ))}
          {points.map((point, index) => {
            const step = last > 0 ? innerWidth / last : innerWidth;
            const left = Math.max(padLeft, x(index) - step / 2);
            const right = Math.min(width - padRight, x(index) + step / 2);
            return (
              <rect
                key={`hit-${point.date}`}
                x={left}
                y={padTop}
                width={right - left}
                height={innerHeight}
                fill="transparent"
                onPointerEnter={() => setHovered(index)}
              />
            );
          })}
          {hovered !== null &&
            points[hovered] &&
            (() => {
              const point = points[hovered];
              const tooltipWidth = 150;
              const tooltipHeight = 48;
              const anchorX = x(hovered);
              const boxX =
                anchorX > width / 2
                  ? anchorX - 12 - tooltipWidth
                  : anchorX + 12;
              return (
                <g pointerEvents="none">
                  <line
                    x1={anchorX}
                    x2={anchorX}
                    y1={padTop}
                    y2={baseline}
                    className="stroke-navy-300"
                    strokeDasharray="3 3"
                  />
                  <rect
                    x={boxX}
                    y={padTop}
                    width={tooltipWidth}
                    height={tooltipHeight}
                    rx="6"
                    className="fill-bg stroke-navy-100 drop-shadow-sm"
                  />
                  <text
                    x={boxX + 10}
                    y={padTop + 15}
                    className="fill-fg-muted text-[10px]"
                  >
                    {formatBucketLabel(point.date, period, true)} ·{" "}
                    {point.paid_orders} đơn
                  </text>
                  <text
                    x={boxX + 10}
                    y={padTop + 35}
                    className="fill-navy-900 text-[12px] font-semibold tabular-nums"
                  >
                    {formatVnd(point.revenue_minor)}
                  </text>
                </g>
              );
            })()}
        </svg>
      ) : (
        <p className="py-8 text-body-sm text-fg-muted">
          Chưa có đơn đã thanh toán {periodMeta.empty}.
        </p>
      )}
    </section>
  );
}

function formatBucketLabel(
  isoDate: string,
  period: RevenuePeriod,
  long = false,
): string {
  const [year, month, day] = isoDate.split("-");
  if (period === "year") return year;
  if (period === "month")
    return long ? `Tháng ${month}/${year}` : `${month}/${year.slice(2)}`;
  return long ? `${day}/${month}/${year}` : `${day}/${month}`;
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
          message:
            cause instanceof Error
              ? cause.message
              : "Không thể tải số liệu tổng quan.",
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
          <h1 className="text-h2 text-navy-900 sm:text-h1">
            Tổng quan cửa hàng
          </h1>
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
            icon={
              <AlertCircle aria-hidden className="size-8 text-danger-600" />
            }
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
                  "p-2.5 transition-colors hover:border-brand-400 min-[360px]:p-3 sm:p-4",
                )}
              >
                <div className="flex items-center justify-between gap-1 text-[12px] font-medium text-navy-600">
                  {label}
                  <span
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-md sm:size-8",
                      tint,
                    )}
                  >
                    <Icon aria-hidden className="size-4" />
                  </span>
                </div>
                <p className="mt-1.5 text-h3 font-semibold text-navy-900 tabular-nums wrap-anywhere sm:text-h2">
                  {value}
                </p>
                <p className="mt-0.5 text-[11px] text-fg-muted tabular-nums">
                  {sub}
                </p>
              </Link>
            ))}
          </div>

          <div className="grid items-stretch gap-5 md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] sm:gap-6">
            <RevenueChart />

            <StockSummary
              summary={data.inventory_summary}
              items={data.low_stock_items}
            />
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
                            {recentOrderCustomerLabel(order)} ·{" "}
                            {numberFormat.format(order.item_count)} sản phẩm ·{" "}
                            <span className="tabular-nums">
                              {formatCreatedAt(order.created_at)}
                            </span>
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
