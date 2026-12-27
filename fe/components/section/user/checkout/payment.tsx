"use client";

import { ArrowRight, Clock3, CreditCard, LockKeyhole, PackageSearch, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ApiRequestError } from "@/lib/api";
import { createStripeSession } from "@/lib/api/payments";
import type { CustomerOrderDetail } from "@/lib/api/orders";
import { getAccessToken, isCurrentSession } from "@/lib/auth-session";
import { formatVnd } from "@/lib/format";
import { canPay, isOrderCode, paymentPath, paymentState, receiptPath, stripeDestination, stripeReturnKey } from "@/lib/payment";
import { useOrderDetail } from "@/lib/use-order-detail";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CartLink, CheckoutLoading, CheckoutMessage, PaymentLayout, primary, primaryLink, textLink } from "./checkout-ui";

export function MissingOrder() {
  return <CheckoutMessage icon={<PackageSearch aria-hidden="true" />} title="Chưa xác định được đơn hàng"
    description="Mở lịch sử đơn hàng để kiểm tra trạng thái và tiếp tục thanh toán.">
    <Link className={primaryLink} href="/account/orders">Xem đơn hàng</Link>
    <CartLink />
  </CheckoutMessage>;
}

export function OrderView({ code, next, children }: {
  code: string;
  next: string;
  children: (order: CustomerOrderDetail, payment: ReturnType<typeof paymentState>, refresh: (background?: boolean) => Promise<void>) => ReactNode;
}) {
  const { data, payment, status, error, refresh } = useOrderDetail(code);
  if (status === "loading") return <CheckoutLoading />;
  if (status === "unauthenticated") {
    return <CheckoutMessage icon={<LockKeyhole aria-hidden="true" />} title="Đăng nhập để xem đơn hàng"
      description="Hãy dùng tài khoản đã đặt đơn này.">
      <Link className={primaryLink} href={`/sign-in?next=${encodeURIComponent(next)}`}>Đăng nhập</Link>
    </CheckoutMessage>;
  }
  if (!data || !payment) {
    return <CheckoutMessage icon={<PackageSearch aria-hidden="true" />} title="Không thể tải đơn hàng"
      description={error || "Vui lòng kiểm tra lại mã đơn."}>
      <Button className={primary} onClick={() => void refresh()}>Thử lại</Button>
      <Link className={textLink} href="/account/orders">Lịch sử đơn hàng</Link>
    </CheckoutMessage>;
  }
  return children(data, payment, refresh);
}

export function PayButton({ order, label }: { order: CustomerOrderDetail; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const code = order.order_code;

  useEffect(() => {
    const reset = () => {
      lock.current = false;
      setBusy(false);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  async function pay() {
    if (lock.current) return;
    if (!canPay(paymentState(order, Date.now()))) {
      router.replace(receiptPath(code));
      return;
    }
    const token = getAccessToken();
    const login = `/sign-in?next=${encodeURIComponent(paymentPath(code))}`;
    if (!token) {
      router.replace(login);
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const session = await createStripeSession(token, code);
      if (!isCurrentSession(token)) return;
      const destination = stripeDestination(session.url);
      // Only remember the order in this tab. The return URL never proves payment.
      try { sessionStorage.setItem(stripeReturnKey, code); } catch { /* Current return URLs include the order code. */ }
      window.location.assign(destination);
    } catch (cause) {
      lock.current = false;
      setBusy(false);
      if (!isCurrentSession(token)) return;
      if (cause instanceof ApiRequestError) {
        if (cause.status === 401) return router.replace(login);
        if (cause.status === 409 && ["order_not_payable", "order_reservation_expired"].includes(cause.message)) {
          return router.replace(receiptPath(code));
        }
        if (cause.status === 404 || cause.status === 403) {
          return setError("Không tìm thấy đơn hàng trong tài khoản này.");
        }
        if (cause.status === 422 || cause.message === "stripe_session_mismatch") {
          return setError("Không thể xác nhận số tiền của đơn. Vui lòng liên hệ hỗ trợ.");
        }
      }
      setError("Không thể mở Stripe. Kiểm tra kết nối và thử lại với đơn này.");
    }
  }

  return <div className="space-y-2">
    <Button size="lg" type="button" className={`${primary} w-full`} onClick={pay} disabled={busy} aria-busy={busy}>
      {busy ? "Đang mở Stripe…" : label}
      {!busy && <ArrowRight aria-hidden="true" className="size-4 shrink-0" />}
    </Button>
    {error && <Alert className="border-danger-600/20 bg-danger-50 text-danger-600">
      <AlertDescription>{error}</AlertDescription>
    </Alert>}
  </div>;
}

export function CheckoutPayment() {
  const params = useSearchParams();
  const code = params.get("order_code") ?? params.get("code");
  const cancelled = params.get("cancelled") === "1";
  if (!isOrderCode(code)) return <MissingOrder />;
  return <OrderView key={code} code={code} next={paymentPath(code) + (cancelled ? "&cancelled=1" : "")}>
    {(order, state) => !canPay(state) ? (
      <CheckoutMessage icon={<CreditCard aria-hidden="true" />}
        title={state === "paid" ? "Đơn hàng đã thanh toán" : "Đơn hàng không thể thanh toán"}
        description={`Xem kết quả đơn ${code} để biết chi tiết.`}>
        <Link className={primaryLink} href={receiptPath(code)}>Xem kết quả</Link>
        <CartLink />
      </CheckoutMessage>
    ) : (
      <PaymentLayout order={order} actions={<>
        <PayButton order={order} label={`${cancelled || state === "failed" ? "Thử lại" : "Thanh toán"} · ${formatVnd(order.total_minor)}`} />
        <CartLink />
      </>}>
        <Card className="border-navy-100 bg-white shadow-sm">
          <CardHeader className="border-b border-navy-100 pb-4">
            <CardTitle className="flex items-center gap-2 text-h3 text-navy-900">
              <CreditCard className="size-5 text-brand-700" aria-hidden="true" />
              <h2>Thanh toán qua Stripe</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-body-sm">
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              <div>
                <p className="text-caption font-semibold tracking-wide text-brand-700 uppercase">Mã đơn hàng</p>
                <p className="mt-1 text-h3 text-navy-900">{code}</p>
              </div>
              <Link className={textLink} href={`/account/orders/${code}`}>
                Chi tiết đơn hàng <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
            {cancelled && <p role="status">Bạn đã rời trang thanh toán. Đơn vẫn được giữ và có thể thử lại.</p>}
            {order.expires_at && <p className="flex items-center gap-2 text-navy-700">
              <Clock3 className="size-4 shrink-0" aria-hidden="true" />
              <span>Giữ hàng đến <time dateTime={order.expires_at} className="font-semibold tabular-nums">
                {new Date(order.expires_at).toLocaleString("vi-VN")}
              </time></span>
            </p>}
            <p className="flex items-start gap-2 rounded-lg bg-navy-50 px-3 py-2 text-caption leading-5 text-navy-700">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              Bạn sẽ được chuyển đến Stripe để thanh toán. Chỉ sử dụng thẻ thử nghiệm.
            </p>
          </CardContent>
        </Card>
      </PaymentLayout>
    )}
  </OrderView>;
}
