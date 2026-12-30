export type AdminDashboardInventorySummary = {
  total_skus: number;
  total_available: number;
  healthy_skus: number;
  low_stock_skus: number;
  out_of_stock_skus: number;
};

export type AdminDashboardLowStockItem = {
  variant_id: number;
  product_id: number;
  product_name: string;
  product_slug: string;
  sku: string;
  size: string | null;
  color: string | null;
  options?: Record<string, string> | null;
  image_url: string | null;
  on_hand: number;
  reserved: number;
  available_quantity: number;
};

export type AdminDashboardRecentOrder = {
  order_code: string;
  status: string;
  payment_status: string | null;
  created_at: string;
  currency: string;
  total_minor: number;
  item_count: number;
  recipient_name: string;
  customer_name: string | null;
  customer_email: string | null;
};

export type AdminDashboardRevenuePoint = {
  date: string;
  revenue_minor: number;
  paid_orders: number;
};

export type AdminDashboardSummary = {
  active_products: number;
  total_orders: number;
  paid_orders: number;
  revenue_minor: number;
  currency: string;
  inventory_summary: AdminDashboardInventorySummary;
  low_stock_items: AdminDashboardLowStockItem[];
  recent_orders: AdminDashboardRecentOrder[];
};

export type AdminAnalyticsTopProduct = {
  product_id: number;
  name: string;
  quantity: number;
};

export type AdminAnalyticsTopSku = {
  sku: string;
  quantity: number;
  available_quantity: number;
};

/**
 * Shared v1 contract for GET /admin/dashboard/analytics?days=30
 */
export type AdminDashboardAnalytics = {
  top_products: AdminAnalyticsTopProduct[];
  status_counts: Record<string, number>;
  top_skus: AdminAnalyticsTopSku[];
  revenue_minor: number;
  paid_orders: number;
};

export type OrderStatusSlice = {
  status: string;
  label: string;
  count: number;
  fill: string;
};

const ORDER_STATUS_CHART_META: Record<string, { label: string; fill: string }> = {
  PENDING_PAYMENT: { label: "Chờ thanh toán", fill: "#f59e0b" },
  PAID: { label: "Đã thanh toán", fill: "#10b981" },
  PROCESSING: { label: "Đang xử lý", fill: "#1e3a5f" },
  SHIPPING: { label: "Đang giao", fill: "#2563eb" },
  COMPLETED: { label: "Hoàn tất", fill: "#047857" },
  CANCELLED: { label: "Đã hủy", fill: "#94a3b8" },
};

export function buildOrderStatusChartData(
  statusCounts: Record<string, number> | null | undefined,
): OrderStatusSlice[] {
  if (!statusCounts || typeof statusCounts !== "object") return [];
  return Object.entries(statusCounts)
    .map(([rawStatus, rawCount]) => {
      const status = rawStatus.trim().toUpperCase();
      const count = Math.max(0, Number(rawCount) || 0);
      const meta = ORDER_STATUS_CHART_META[status] ?? { label: status, fill: "#64748b" };
      return { status, label: meta.label, count, fill: meta.fill };
    })
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count);
}

export function analyticsPath(days: number): string {
  const safeDays = Number.isInteger(days) && days >= 1 && days <= 366 ? days : 30;
  return `dashboard/analytics?days=${safeDays}`;
}

export function formatLowStockVariantLabel(
  item: Pick<AdminDashboardLowStockItem, "sku" | "size" | "color" | "options">,
): string {
  if (item.options && Object.keys(item.options).length > 0) {
    const attrs = Object.values(item.options)
      .map((v) => v.trim())
      .filter(Boolean)
      .join(" / ");
    return attrs ? `${item.sku} · ${attrs}` : item.sku;
  }
  const attributes = [item.size, item.color].filter(Boolean).join(" / ");
  return attributes ? `${item.sku} · ${attributes}` : item.sku;
}

export function recentOrderCustomerLabel(
  order: Pick<AdminDashboardRecentOrder, "customer_name" | "recipient_name" | "customer_email">,
): string {
  return (
    order.customer_name?.trim() ||
    order.recipient_name.trim() ||
    order.customer_email?.trim() ||
    "Khách hàng"
  );
}

export function stockSummarySegments(summary: AdminDashboardInventorySummary) {
  const total = Math.max(0, summary.total_skus);
  const healthy = Math.max(0, summary.healthy_skus);
  const low = Math.max(0, summary.low_stock_skus);
  const empty = Math.max(0, summary.out_of_stock_skus);
  return {
    total,
    groups: [
      { name: "Trên 3 chiếc", count: healthy, color: "text-navy-700", fill: "#1e3a5f", start: 0 },
      { name: "Còn 1–3 chiếc", count: low, color: "text-brand-600", fill: "#f97316", start: healthy },
      { name: "Hết hàng", count: empty, color: "text-danger-600", fill: "#dc2626", start: healthy + low },
    ],
  };
}
