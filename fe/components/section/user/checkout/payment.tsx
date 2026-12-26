"use client";

import { useEffect, useRef, useState } from "react";
import { customerMessage } from "@/lib/storefront/display-text";
import Link from "next/link";
import { getAccessToken, isCurrentSession } from "@/lib/auth-session";
import { createStripeSession } from "@/lib/api/payments";
import { checkoutPaymentState } from "@/lib/checkout-payment-state";
import { formatPrice } from "@/lib/storefront/catalog";
import { CheckoutGate, CheckoutLoading } from "./checkout-ui";
import { useCheckoutOrder } from "./use-checkout-order";
import styles from "./checkout.module.css";

export function CheckoutPayment({ code, cancelled = false }: { code: string; cancelled?: boolean }) {
  const { data: order, status, error, refresh } = useCheckoutOrder(code);
  const [pending, setPending] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const busy = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function pay() {
    if (busy.current || !order || checkoutPaymentState(order) !== "pending") return;
    const token = getAccessToken();
    if (!token) { await refresh(); return; }
    busy.current = true;
    setPending(true);
    setPaymentError("");
    try {
      const session = await createStripeSession(token, order.order_code);
      if (mounted.current && isCurrentSession(token)) window.location.assign(session.url);
    } catch (requestError) {
      if (!mounted.current || !isCurrentSession(token)) return;
      const message = requestError instanceof Error ? requestError.message : "Chưa mở được thanh toán. Hãy thử lại.";
      const messages: Record<string, string> = {
        order_reservation_expired: "Lượt giữ hàng đã hết hạn. Kiểm tra giỏ trước khi đặt đơn mới.",
        order_not_payable: "Đơn hoặc phiên thanh toán đang được xử lý. Hãy cập nhật trạng thái đơn.",
        stripe_checkout_failed: "Chưa kết nối được Stripe. Đơn đã được lưu. Bạn có thể thử lại.",
        stripe_test_not_configured: "Thanh toán Stripe thử nghiệm chưa được cấu hình. Đơn của bạn đã được lưu.",
      };
      setPaymentError(messages[message] ?? customerMessage(requestError, "Chưa mở được thanh toán. Hãy thử lại."));
      await refresh();
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  if (status === "loading") return <CheckoutLoading />;
  return <CheckoutGate ready signedIn={status !== "unauthenticated"}
    next={`/checkout/payment?order_code=${encodeURIComponent(code)}`}>
    <section className={`${styles.card} mx-auto flex max-w-2xl flex-col items-start gap-4 p-6`}>
      {!order ? <>
        <p role="alert">{error}</p>
        <button type="button" onClick={() => void refresh()} className={styles.secondary}>Thử lại</button>
      </> : <>
        <h2 className="text-xl font-semibold">Đơn {order.order_code}</h2>
        <p>Tổng phải trả: <strong>{formatPrice(order.total_minor)}</strong></p>
        {cancelled && checkoutPaymentState(order) === "pending" &&
          <p>Bạn đã quay lại từ Stripe. Đơn vẫn đang chờ thanh toán trong thời gian giữ hàng.</p>}
        {checkoutPaymentState(order) === "pending" ? <>
          {order.expires_at && <p>Giữ hàng đến {new Date(order.expires_at).toLocaleString("vi-VN")}.</p>}
          <button type="button" disabled={pending} onClick={() => void pay()} className={styles.primary}>
            {pending ? "Đang mở Stripe…" : "Thanh toán qua Stripe thử nghiệm"}
          </button>
        </> : <p>Đơn đã thanh toán, đã đóng hoặc cần đối soát. Xem trạng thái từ hệ thống trước khi tiếp tục.</p>}
        <Link href={`/checkout/result/${encodeURIComponent(order.order_code)}`} className={styles.link}>Xem kết quả thanh toán</Link>
        <Link href={`/account/orders/${encodeURIComponent(order.order_code)}`} className={styles.link}>Chi tiết và hủy đơn</Link>
      </>}
      {paymentError && <p role="alert" className={styles.error}>{paymentError}</p>}
      <Link href="/cart" className={styles.link}>Quay lại giỏ hàng</Link>
    </section>
  </CheckoutGate>;
}
