import type { AdminOrderDetail, AdminOrderStatus, AdminOrderSummary } from "./types";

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

export type FulfilmentApiStatus = "processing" | "shipping" | "completed";

export function adminCancellationRequest(order: Pick<AdminOrderDetail, "can_cancel">, input: string) {
  const reason = input.trim();
  if (!order.can_cancel || !reason || reason.length > 500) return null;
  return { status: "cancelled" as const, reason };
}

export function reservationLabel(status: AdminOrderDetail["reservation_status"]) {
  if (!status) return "Chưa giữ hàng";
  return { held: "Đang giữ", captured: "Đã trừ kho", released: "Đã trả tồn", expired: "Đã hết hạn" }[status];
}

export type NextOrderTransition = {
  apiStatus: FulfilmentApiStatus;
  nextStatus: AdminOrderStatus;
  actionLabel: string;
  targetLabel: string;
};

const NEXT_TRANSITIONS: Partial<Record<AdminOrderStatus, NextOrderTransition>> = {
  PAID: {
    apiStatus: "processing",
    nextStatus: "PROCESSING",
    actionLabel: "Chuyển sang Đang xử lý",
    targetLabel: "Đang xử lý",
  },
  PROCESSING: {
    apiStatus: "shipping",
    nextStatus: "SHIPPING",
    actionLabel: "Chuyển sang Đang giao",
    targetLabel: "Đang giao",
  },
  SHIPPING: {
    apiStatus: "completed",
    nextStatus: "COMPLETED",
    actionLabel: "Xác nhận Hoàn tất",
    targetLabel: "Hoàn tất",
  },
};

export const FULFILMENT_STEPS: Array<{ status: AdminOrderStatus; label: string }> = [
  { status: "PAID", label: "Đã thanh toán" },
  { status: "PROCESSING", label: "Đang xử lý" },
  { status: "SHIPPING", label: "Đang giao" },
  { status: "COMPLETED", label: "Hoàn tất" },
];

export function nextFulfilmentTransition(status: string): NextOrderTransition | null {
  const normalized = status.trim().toUpperCase() as AdminOrderStatus;
  return NEXT_TRANSITIONS[normalized] ?? null;
}

export function fulfilmentStepIndex(status: string): number {
  const normalized = status.trim().toUpperCase() as AdminOrderStatus;
  return FULFILMENT_STEPS.findIndex((step) => step.status === normalized);
}

export function paymentStatusMeta(status: string | null): { label: string; tone: OrderStatusTone } {
  const normalized = status?.trim().toUpperCase() ?? "";
  switch (normalized) {
    case "PAID":
      return { label: "Đã thanh toán", tone: "success" };
    case "UNPAID":
    case "PENDING":
    case "":
      return { label: "Chưa thanh toán", tone: "warning" };
    case "FAILED":
      return { label: "Thanh toán lỗi", tone: "muted" };
    case "EXPIRED":
      return { label: "Hết hạn thanh toán", tone: "muted" };
    case "REFUNDED":
      return { label: "Đã hoàn tiền", tone: "info" };
    default:
      return { label: status ?? "Chưa rõ", tone: "muted" };
  }
}
