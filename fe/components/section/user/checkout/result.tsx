"use client";

import Link from "next/link";
import { checkoutPaymentState } from "@/lib/checkout-payment-state";
import { formatPrice } from "@/lib/storefront/catalog";
import { CheckoutGate, CheckoutLoading } from "./checkout-ui";
import { useCheckoutOrder } from "./use-checkout-order";
import styles from "./checkout.module.css";

const messages = {
  paid: "Thanh toán đã được xác nhận.",
  pending: "Đang chờ xác nhận thanh toán từ hệ thống. Trang tự kiểm tra trong 30 giây đầu; bạn cũng có thể bấm cập nhật trạng thái.",
  review: "Thanh toán đang chờ đối soát. Liên hệ hỗ trợ kèm mã đơn và kiểm tra trạng thái trước khi thanh toán lại.",
  cancelled: "Đơn hàng đã được hủy.",
  expired: "Đã hết thời gian giữ hàng. Kiểm tra lại giỏ trước khi đặt đơn mới.",
  unavailable: "Đơn hàng hiện chưa thể thanh toán. Xem chi tiết để kiểm tra trạng thái.",
};

export function CheckoutResult({ code }: { code: string }) {
  const { data: order, status, error, refresh } = useCheckoutOrder(code, true);
  if (status === "loading") return <CheckoutLoading />;
  return <CheckoutGate ready signedIn={status !== "unauthenticated"}
    next={`/checkout/result/${encodeURIComponent(code)}`}>
    <section className={`${styles.card} mx-auto flex max-w-2xl flex-col items-start gap-4 p-6`}>
      <h2 className="break-all text-xl font-semibold">Đơn {code}</h2>
      {order ? <>
        <p role="status">{messages[checkoutPaymentState(order)]}</p>
        <p>Tổng tiền: <strong>{formatPrice(order.total_minor)}</strong></p>
        {checkoutPaymentState(order) === "pending" &&
          <Link href={`/checkout/payment?order_code=${encodeURIComponent(code)}`} className={styles.primary}>Tiếp tục thanh toán</Link>}
        <Link href={`/account/orders/${encodeURIComponent(code)}`} className={styles.link}>Xem chi tiết đơn</Link>
      </> : <p role="alert">{error}</p>}
      <button type="button" className={styles.secondary} onClick={() => void refresh()}>Cập nhật trạng thái</button>
      <Link href="/cart" className={styles.link}>Về giỏ hàng</Link>
    </section>
  </CheckoutGate>;
}
