/**
 * Giá hiển thị theo chuẩn UI Figma Velohaus (chốt cho HN02 handoff):
 * - Giá thường: một số đậm, màu fg (navy).
 * - Đang sale: giá sale đậm bên trái, giá gốc gạch ngang màu muted bên phải,
 *   badge giảm giá (-X%) hoặc badge "Tiết kiệm X" tùy nơi dùng.
 * - Khoảng giá nhiều SKU (thẻ danh sách): "từ X ₫".
 * Bản tiếng Việt hiển thị VNĐ; bản tiếng Anh hiển thị USD (chỉ khi có tỷ giá
 * cấu hình — BE chỉ trả giá VND, client không tự quy đổi).
 * Số tiền là đơn vị nhỏ nhất từ API; client không tự tính lại tổng.
 */
const vndFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  currencyDisplay: "narrowSymbol",
  maximumFractionDigits: 0,
});

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export type MoneyCurrency = "VND" | "USD";

export function formatMoney(amountMinor: number, currency: MoneyCurrency = "VND") {
  // VND minor = đồng (×1). USD minor = cent (÷100) — chỉ dùng khi đã quy đổi từ tỷ giá.
  return currency === "USD" ? usdFormatter.format(amountMinor / 100) : vndFormatter.format(amountMinor);
}

export function formatVnd(amountMinor: number) {
  return formatMoney(amountMinor, "VND");
}
