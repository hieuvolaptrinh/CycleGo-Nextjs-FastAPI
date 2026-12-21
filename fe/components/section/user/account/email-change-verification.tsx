"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { EmailCodeDelivery } from "@/lib/api/auth";
import { authErrorMessage } from "../auth/auth-errors";
import { Field, primaryAction, textAction } from "../auth/form-ui";

type Props = {
  delivery: EmailCodeDelivery;
  onVerify: (code: string) => Promise<void>;
  onResend: () => Promise<EmailCodeDelivery>;
  onEdit: () => void;
};

export function EmailChangeVerification({ delivery, onVerify, onResend, onEdit }: Props) {
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(delivery.resend_after);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const pending = useRef(false);
  const counting = cooldown > 0;

  useEffect(() => {
    if (!counting) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [counting]);

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try { await onVerify(code); }
    catch (requestError) { setError(authErrorMessage(requestError)); }
    finally { pending.current = false; setBusy(false); }
  }

  async function resend() {
    if (pending.current || cooldown > 0) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await onResend();
      setCooldown(response.resend_after);
      setCode("");
      setNotice("Đã gửi lại mã đến email mới. Mã trước đó không còn hiệu lực.");
    } catch (requestError) { setError(authErrorMessage(requestError)); }
    finally { pending.current = false; setBusy(false); }
  }

  return (
    <section aria-labelledby="email-change-title" className="mt-6 max-w-xl rounded-xl border border-emerald-200 bg-emerald-50 p-5">
      <h3 id="email-change-title" className="text-lg font-semibold text-emerald-950">Xác thực email mới</h3>
      <p className="mt-2 text-sm leading-6 text-zinc-700">Mã 6 số được gửi đến <strong className="break-all">{delivery.email}</strong>. Email hiện tại được giữ nguyên cho đến khi bạn xác thực thành công.</p>
      <p id="email-change-hint" className="mt-2 text-xs leading-5 text-zinc-600">Mã có hiệu lực 10 phút, tối đa 5 lần nhập sai và 5 lần gửi trong một giờ.</p>
      <form onSubmit={verify} className="mt-4 space-y-4" aria-label="Xác thực email mới" aria-busy={busy}>
        <Field label="Mã xác thực email mới" name="email_change_code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required disabled={busy} value={code}
          onChange={(event) => setCode(event.target.value.replace(/[^0-9]/g, "").slice(0, 6))} aria-describedby="email-change-hint" placeholder="000000" />
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
        <button type="submit" className={primaryAction} disabled={busy}>{busy ? "Đang xử lý…" : "Xác thực và đổi email"}</button>
      </form>
      <div className="mt-3 flex flex-wrap justify-between gap-3">
        <button type="button" className={textAction} disabled={busy || cooldown > 0} onClick={resend}>{cooldown > 0 ? `Gửi lại mã sau ${cooldown}s` : "Gửi lại mã"}</button>
        <button type="button" className={textAction} disabled={busy} onClick={onEdit}>Sửa lại email</button>
      </div>
    </section>
  );
}
