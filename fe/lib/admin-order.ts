import type { AdminOrderStatus, AdminOrderSummary } from "./types";

export type OrderStatusFilter = "" | AdminOrderStatus;

export type OrderStatusTone = "warning" | "success" | "navy" | "info" | "muted";

export type OrderStatusMeta = {
  value: AdminOrderStatus | string;
  label: string;
  tone: OrderStatusTone;
};

export const ORDER_STATUS_OPTIONS: Array<{ value: OrderStatusFilter; label: string }> = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "PENDING_PAYMENT", label: "Chờ thanh toán" },
  { value: "PAID", label: "Đã thanh toán" },
  { value: "PROCESSING", label: "Đang xử lý" },
  { value: "SHIPPING", label: "Đang giao" },
  { value: "COMPLETED", label: "Hoàn tất" },
  { value: "CANCELLED", label: "Đã hủy" },
];

const STATUS_META: Record<AdminOrderStatus, { label: string; tone: OrderStatusTone }> = {
  PENDING_PAYMENT: { label: "Chờ thanh toán", tone: "warning" },
  PAID: { label: "Đã thanh toán", tone: "success" },
  PROCESSING: { label: "Đang xử lý", tone: "navy" },
  SHIPPING: { label: "Đang giao", tone: "info" },
  COMPLETED: { label: "Hoàn tất", tone: "success" },
  CANCELLED: { label: "Đã hủy", tone: "muted" },
};

export function orderStatusMeta(status: string): OrderStatusMeta {
  const normalized = status.trim().toUpperCase() as AdminOrderStatus;
  const matched = STATUS_META[normalized];
  if (matched) {
    return { value: normalized, ...matched };
  }
  return { value: status, label: status, tone: "muted" };
}

export function adminOrderListPath(
  query: string,
  status: OrderStatusFilter,
  page: number,
  pageSize = 20,
): string {
  const params = new URLSearchParams({
    page: String(Math.max(1, page)),
    page_size: String(pageSize),
  });
  const trimmed = query.trim();
  if (trimmed) params.set("q", trimmed);
  if (status) params.set("status", status);
  return `orders?${params}`;
}

export function orderCustomerName(order: Pick<AdminOrderSummary, "recipient_name" | "customer">): string {
  return (
    order.customer.full_name?.trim() ||
    order.recipient_name.trim() ||
    order.customer.email?.trim() ||
    "Khách hàng"
  );
}

export function orderEmptyMessage(query: string, status: OrderStatusFilter): string {
  const trimmed = query.trim();
  if (trimmed && status) {
    return `Không có đơn nào khớp “${trimmed}” ở trạng thái ${orderStatusMeta(status).label.toLowerCase()}.`;
  }
  if (trimmed) {
    return `Không tìm thấy đơn hàng nào khớp “${trimmed}”.`;
  }
  if (status) {
    return `Chưa có đơn hàng nào ở trạng thái ${orderStatusMeta(status).label.toLowerCase()}.`;
  }
  return "Chưa có đơn hàng nào được tạo.";
}

export function totalOrderPages(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
}
