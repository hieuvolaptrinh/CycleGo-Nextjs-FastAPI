"use client";

import { Check, Clock3, TriangleAlert, X } from "lucide-react";
import { OrderEmailStatus } from "../order-email-status";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { CustomerOrderDetail } from "@/lib/api/orders";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { canPay, isOrderCode, type paymentState, receiptPath, stripeReturnKey } from "@/lib/payment";
import { useCart } from "@/components/section/user/cart/cart-provider";
import { CartLink, CheckoutLoading, PaymentLayout, primary, primaryLink, outlineLink } from "./checkout-ui";
import { MissingOrder, OrderView, PayButton } from "./payment";

export function StripeReturn() {
  const router = useRouter();
  const payment = useSearchParams().get("payment");
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      let code = null;
      try {
        code = sessionStorage.getItem(stripeReturnKey);
      } catch {
        // Private browsing may block storage. Offer the authenticated order history.
      }
      if (!isOrderCode(code)) return setMissing(true);
      router.replace(receiptPath(code) + (payment === "cancel" ? "?payment=cancel" : ""));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [payment, router]);
  return missing ? <MissingOrder /> : <CheckoutLoading />;
}

export function CheckoutResult({ code }: { code: string }) {
  const cancelled = useSearchParams().get("payment") === "cancel";
  if (!isOrderCode(code)) return <MissingOrder />;
  return <OrderView key={code} code={code} next={receiptPath(code) + (cancelled ? "?payment=cancel" : "")}>
    {(order, state, refresh) => <Receipt order={order} state={state} cancelled={cancelled} refresh={refresh} />}
  </OrderView>;
}

const messages = {
  paid: ["Đã thanh toán", "CycleGo đã nhận thanh toán. Bạn có thể theo dõi đơn hàng trong tài khoản."],
  pending: ["Đang xác nhận thanh toán", "CycleGo đang chờ xác nhận từ Stripe. Vui lòng không thanh toán lần nữa."],
  failed: ["Thanh toán chưa thành công", "Bạn có thể thử lại với cùng mã đơn trong thời gian giữ hàng."],
  unpaid: ["Chưa thanh toán", "Đơn hàng đã được tạo. Bạn có thể tiếp tục thanh toán."],
  stopped: ["Bạn đã rời trang thanh toán", "Đơn hàng vẫn được giữ. Bạn có thể thử lại với cùng mã đơn."],
  cancelled: ["Đơn hàng đã hủy", "Hãy kiểm tra giỏ hàng trước khi đặt đơn mới."],
  expired: ["Đã hết thời gian giữ hàng", "Kiểm tra lại tồn kho trong giỏ. Nếu đã bị trừ tiền, hãy liên hệ hỗ trợ trước khi đặt lại."],
  review: ["Cần kiểm tra giao dịch", "Vui lòng cung cấp mã đơn cho bộ phận hỗ trợ. Không thanh toán lại trong lúc đối soát."],
  refunded: ["Đã hoàn tiền", "Xem thông tin giao dịch trong chi tiết đơn hàng."],
};

function Receipt({ order, state, cancelled, refresh }: {
  order: CustomerOrderDetail;
  state: ReturnType<typeof paymentState>;
  cancelled: boolean;
  refresh: (background?: boolean) => Promise<void>;
}) {
  const { refresh: refreshCart } = useCart();
  const [checks, setChecks] = useState(0);
  const view = cancelled && (state === "pending" || state === "unpaid") ? "stopped" : state;
  const waiting = view === "pending";
  const paid = view === "paid";
  const [title, description] = messages[view];
  const Icon = paid ? Check : waiting || view === "unpaid" ? Clock3 : view === "review" ? TriangleAlert : X;
  const tone = paid ? "bg-success-50 text-success-600" : view === "failed" || view === "cancelled"
    ? "bg-danger-50 text-danger-600" : "bg-warning-50 text-warning-600";

  useEffect(() => {
    if (paid) void refreshCart();
  }, [paid, refreshCart]);

  useEffect(() => {
    if (!waiting || checks >= 15) return;
    const timer = window.setTimeout(async () => {
      if (!document.hidden) await refresh(true);
      setChecks(previous => previous + 1);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [waiting, checks, refresh]);

  return (
    <PaymentLayout order={order} actions={<>
      {canPay(state) && !waiting && <PayButton order={order} label={view === "unpaid" ? "Thanh toán" : "Thử thanh toán lại"} />}
      {(waiting || view === "review") && <Button type="button" size="lg" className={primary} onClick={() => void refresh()}>Kiểm tra lại</Button>}
      <Link href={`/account/orders/${order.order_code}`} className={paid ? primaryLink : outlineLink}>Xem đơn hàng</Link>
      {paid ? <Link href="/products" className={outlineLink}>Tiếp tục mua sắm</Link> : !waiting && <CartLink />}
    </>}>
      <Card className="border-navy-100 bg-white shadow-sm">
        <CardContent>
          <div className="flex items-start gap-4 py-2" role="status">
            <span className={`grid size-12 shrink-0 place-items-center rounded-full ${tone}`}>
              <Icon className="size-6" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-h2 text-navy-900">{title}</h2>
              <p className="mt-1 text-body-sm leading-6 text-fg-muted">{description}</p>
              {waiting && checks >= 15 && <p className="mt-2 text-body-sm text-navy-700">Chưa có kết quả. Bạn có thể kiểm tra lại hoặc xem lịch sử đơn hàng sau.</p>}
            </div>
          </div>
          <dl className="mt-4 flex flex-wrap justify-between gap-4 border-t border-navy-100 pt-4 text-body-sm text-fg-muted sm:grid sm:grid-cols-2">
            <div><dt>Mã đơn hàng</dt><dd className="mt-1 font-semibold text-navy-900">{order.order_code}</dd></div>
            <div><dt>Ngày đặt</dt><dd className="mt-1 font-semibold text-navy-900">
              <time dateTime={order.created_at}>{new Date(order.created_at).toLocaleDateString("vi-VN")}</time>
            </dd></div>
          </dl>
        </CardContent>
      </Card>
      {paid && order.email_status && <div className="mt-5"><OrderEmailStatus order={order} refresh={refresh} /></div>}
    </PaymentLayout>
  );
}
