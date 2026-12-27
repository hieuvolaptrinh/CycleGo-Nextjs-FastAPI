"use client";

import { useEffect, useRef, useState } from "react";
import { Mail, MailCheck, MailWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAccessToken, isCurrentSession } from "@/lib/auth-session";
import { resendOrderEmail, type CustomerOrderDetail } from "@/lib/api/orders";

export function OrderEmailStatus({ order, refresh }: {
  order: CustomerOrderDetail;
  refresh: (background?: boolean) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const status = order.email_status;
  const sending = status === "PENDING" || status === "SENDING";
  useEffect(() => {
    if (!sending) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      if (++attempts >= 10) window.clearInterval(timer);
      if (!document.hidden) void refresh(true);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [sending, order.order_code, refresh]);

  if (!status || order.payment_status !== "PAID") return null;
  const failed = status === "FAILED";
  const Icon = failed ? MailWarning : sending ? Mail : MailCheck;

  async function resend() {
    if (lock.current) return;
    const token = getAccessToken();
    if (!token) return setError("Vui lòng đăng nhập lại để gửi thư.");
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await resendOrderEmail(token, order.order_code);
    } catch {
      setError("Chưa thể gửi lại thư. Vui lòng kiểm tra trạng thái đơn hàng.");
    } finally {
      if (isCurrentSession(token)) await refresh(true);
      lock.current = false;
      setBusy(false);
    }
  }

  return <section aria-label="Email xác nhận" className="rounded-xl border border-navy-100 bg-white p-4 text-body-sm text-navy-900">
    <div className="flex items-start gap-3" role="status">
      <Icon aria-hidden="true" className={failed ? "size-5 shrink-0 text-warning-600" : "size-5 shrink-0 text-navy-700"} />
      <div>
        <h3 className="font-semibold">{busy || sending ? "Đang gửi email xác nhận" :
          failed ? "Chưa gửi được email xác nhận" : "Đã gửi email xác nhận"}</h3>
        <p className="mt-1 text-fg-muted">{failed ? "Đơn hàng vẫn được ghi nhận là đã thanh toán." :
          sending ? "Bạn có thể xem lại trạng thái trong chi tiết đơn hàng." : "Kiểm tra hộp thư của tài khoản đặt hàng và cả thư mục thư rác."}</p>
        {failed && order.can_resend_email && <Button type="button" variant="outline" disabled={busy}
          className="mt-3 min-h-11" onClick={resend}>{busy ? "Đang gửi…" : "Gửi lại email"}</Button>}
        {failed && !order.can_resend_email && <p>Liên hệ hỗ trợ kèm mã đơn hàng để nhận xác nhận.</p>}
        {failed && error && <p role="alert" className="mt-2 text-danger-600">{error}</p>}
      </div>
    </div>
  </section>;
}
