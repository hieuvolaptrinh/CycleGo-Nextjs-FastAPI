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

export function formatLowStockVariantLabel(
  item: Pick<AdminDashboardLowStockItem, "sku" | "size" | "color">,
): string {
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
      { name: "Trên 3 chiếc", count: healthy, color: "text-navy-700", start: 0 },
      { name: "Còn 1–3 chiếc", count: low, color: "text-brand-600", start: healthy },
      { name: "Hết hàng", count: empty, color: "text-danger-600", start: healthy + low },
    ],
  };
}
