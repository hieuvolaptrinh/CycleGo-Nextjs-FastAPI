// The API defaults to "Home". Keep edited address values intact when saving.
export function addressLabel(label: string) {
  return label === "Home" ? "Nhà riêng" : label;
}

const messages = new Map([
  ["cart_empty", "Giỏ hàng trống. Hãy thêm sản phẩm trước khi đặt hàng."],
  ["checkout_key_reused", "Giỏ hàng đã thay đổi. Hãy kiểm tra đơn hàng trước khi thử lại."],
  ["checkout_variant_unavailable", "Phiên bản đã chọn không còn bán. Hãy cập nhật giỏ hàng."],
  ["insufficient_stock", "Không đủ hàng. Hãy giảm số lượng hoặc xóa sản phẩm hết hàng."],
  ["shipping_address_incomplete", "Bổ sung tỉnh/thành và thông tin nhận hàng trong địa chỉ."],
  ["Product variant is out of stock", "Phiên bản này đã hết hàng."],
  ["Failed to fetch", "Không thể kết nối. Vui lòng kiểm tra mạng và thử lại."],
]);

export function customerMessage(error: unknown, fallback: string) {
  const text = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  return messages.get(text) ?? (/[àáạảãâăèéẹẻẽêìíịỉĩòóọỏõôơùúụủũưỳýỵỷỹđ\u1ea0-\u1ef9]/iu.test(text) ? text : fallback);
}
