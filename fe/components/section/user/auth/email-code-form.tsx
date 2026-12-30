"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, Eye, EyeOff, LoaderCircle, Mail } from "lucide-react";
import { requestEmailCode, resetPassword, verifyEmail } from "@/lib/api/auth";
import { clearSession } from "@/lib/storefront/store";
import { Field, fieldValue } from "./form-ui";
import { safeReturnPath } from "./return-path";
import { authErrorMessage } from "./auth-errors";
import { useAuthSuccess } from "./use-auth-success";

const inputClass = "h-12 rounded-md border-neutral-200 bg-neutral-0 px-3.5 text-base text-navy-900 focus-visible:border-navy-600 focus-visible:ring-navy-200/40";
const buttonClass = "cursor-pointer inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-brand-600 px-5 py-3 text-sm font-bold text-navy-900 hover:bg-brand-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-50";
const linkClass = "cursor-pointer inline-flex min-h-11 items-center justify-center rounded-sm text-sm font-semibold text-navy-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-50";

function VerificationCodeInput({ code, onChange, disabled }: { code: string; onChange: (code: string) => void; disabled: boolean }) {
  const [position, setPosition] = useState(0);

  return (
    <div className="space-y-2">
      <label htmlFor="verification-code" className="block text-[0.9375rem] font-medium text-navy-900">Mã xác thực 6 số</label>
      <div className="relative">
        <input
          id="verification-code"
          name="code"
          className="peer absolute inset-0 h-full w-full cursor-text rounded-md text-base text-transparent caret-transparent opacity-0 disabled:cursor-not-allowed"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          disabled={disabled}
          aria-describedby="email-code-help"
          value={code}
          onChange={(event) => {
            const input = event.currentTarget;
            const next = input.value.replace(/[^0-9]/g, "");
            setPosition(Math.min(input.selectionStart ?? next.length, next.length));
            onChange(next);
          }}
          onSelect={(event) => setPosition(event.currentTarget.selectionStart ?? 0)}
          onClick={(event) => {
            const input = event.currentTarget;
            const { left, width } = input.getBoundingClientRect();
            const index = Math.min(code.length, 5, Math.max(0, Math.floor(((event.clientX - left) / width) * 6)));
            input.setSelectionRange(index, Math.min(index + 1, code.length));
            setPosition(index);
          }}
          onPaste={(event) => {
            const digits = event.clipboardData.getData("text").replace(/[^0-9]/g, "").slice(0, 6);
            if (digits.length !== 6) return;
            event.preventDefault();
            onChange(digits);
            setPosition(6);
          }}
        />
        <div aria-hidden="true" className="pointer-events-none grid grid-cols-6 gap-1.5 peer-focus:[&>[data-active=true]]:border-navy-600 peer-focus:[&>[data-active=true]]:ring-2 peer-focus:[&>[data-active=true]]:ring-navy-200/60 peer-disabled:opacity-60 sm:gap-2">
          {Array.from({ length: 6 }, (_, index) => (
            <span key={index} data-active={index === Math.min(position, 5)} className="grid h-12 place-items-center rounded-md border border-neutral-200 bg-bg-subtle font-mono text-xl font-semibold text-navy-900">
              {code[index]}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function EmailCodeForm({ purpose }: { purpose: "verify" | "reset" }) {
  const params = useSearchParams();
  return <EmailCodeFields key={`${purpose}:${params.toString()}`} purpose={purpose} />;
}

function EmailCodeFields({ purpose }: { purpose: "verify" | "reset" }) {
  const params = useSearchParams();
  const router = useRouter();
  const next = safeReturnPath(params.get("next"));
  const adminTarget = next === "/admin" || /^\/admin[/?#]/.test(next);
  const [rememberMe, setRememberMe] = useState(params.get("remember") === "1");
  const remember = rememberMe && !adminTarget;
  const wasSent = purpose === "verify" && params.get("sent") === "1";
  const deliveryFailed = purpose === "verify" && params.get("delivery") === "failed";
  const [phase, setPhase] = useState<"request" | "code" | "done">(purpose === "verify" ? "code" : "request");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(wasSent ? 60 : 0);
  const [error, setError] = useState(deliveryFailed ? "Chưa gửi được mã xác thực. Vui lòng chọn Gửi lại mã để thử lại." : "");
  const [notice, setNotice] = useState("");
  const [working, setBusy] = useState(false);
  const { showSuccess, redirecting } = useAuthSuccess("Xác thực email thành công");
  const busy = working || redirecting;
  const [showPassword, setShowPassword] = useState(false);
  const inFlight = useRef(false);
  const counting = cooldown > 0;

  useEffect(() => {
    if (!counting) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [counting]);

  async function sendCode() {
    if (inFlight.current || redirecting || cooldown > 0) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const delivery = await requestEmailCode(email.trim().toLowerCase(), purpose);
      setEmail(delivery.email);
      setCode("");
      setPhase("code");
      setCooldown(delivery.resend_after);
      if (purpose === "verify") {
        router.replace(`/verify-email?${new URLSearchParams({ email: delivery.email, next, sent: "1", ...(remember ? { remember: "1" } : {}) })}`, { scroll: false });
      }
      setNotice(purpose === "reset"
        ? "Nếu bạn đã xác nhận địa chỉ email này với CycleGo, hãy mở hộp thư để lấy mã đặt lại mật khẩu."
        : "Hãy mở hộp thư để lấy mã. Nếu chưa thấy email, hãy kiểm tra mục Thư rác.");
    } catch (requestError) {
      setError(authErrorMessage(requestError));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || redirecting) return;
    if (phase === "request") { await sendCode(); return; }
    const form = new FormData(event.currentTarget);
    const password = String(form.get("new_password") ?? "");
    if (purpose === "reset" && password !== String(form.get("confirm_password") ?? "")) {
      setError("Mật khẩu xác nhận chưa khớp.");
      return;
    }
    if (purpose === "reset" && new TextEncoder().encode(password).length > 72) {
      setError("Mật khẩu mới quá dài. Hãy dùng mật khẩu ngắn hơn.");
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (purpose === "verify") {
        await verifyEmail(email.trim().toLowerCase(), fieldValue(form, "code"), remember);
        showSuccess(next);
      } else {
        await resetPassword(email.trim().toLowerCase(), fieldValue(form, "code"), password);
        clearSession();
        setPhase("done");
      }
    } catch (requestError) {
      setError(authErrorMessage(requestError));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  if (purpose === "verify" && !email.trim()) return (
    <div className="mt-4 space-y-3">
      <p role="alert" className="text-sm leading-6 text-neutral-600">Vui lòng đăng nhập để tiếp tục xác thực email.</p>
      <Link className={buttonClass} href={{ pathname: "/sign-in", query: { next } }}>Đến trang đăng nhập <ArrowRight aria-hidden="true" className="size-4" /></Link>
    </div>
  );

  if (phase === "done") return (
    <div className="mt-4 space-y-3">
      <div role="status" className="rounded-md border border-navy-200 bg-navy-50 p-5 text-navy-800">
        <CheckCircle2 aria-hidden="true" className="mb-3 size-7" />
        <h2 className="text-lg font-semibold tracking-tight">Đã đặt lại mật khẩu</h2>
        <p className="mt-2 text-sm leading-6">CycleGo đã đăng xuất tài khoản này ở mọi nơi. Hãy đăng nhập lại bằng mật khẩu mới.</p>
      </div>
      <Link className={buttonClass} href={{ pathname: "/sign-in", query: { next, reason: "password-reset" } }}>Đến trang đăng nhập <ArrowRight aria-hidden="true" className="size-4" /></Link>
    </div>
  );

  return (
    <div className="mt-4">
      <form className="space-y-3" onSubmit={submit} aria-busy={busy}>
        {phase === "request" ? (
          <Field className={inputClass} label="Email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="ban@example.com" disabled={busy} />
        ) : (
          <>
            <div className="rounded-md border border-neutral-200 bg-bg-subtle px-3 py-2.5 text-sm leading-5">
              <p className="flex items-start gap-2"><Mail aria-hidden="true" className="mt-0.5 size-4 shrink-0" /><span className="min-w-0 wrap-anywhere"><span className="font-semibold">Email nhận mã</span> · {email}</span></p>
              <p className="mt-1.5 text-xs leading-5 text-neutral-600">Dùng mã mới nhất trong vòng 10 phút. Bạn có thể nhận tối đa 5 mã mỗi giờ. Nếu nhập sai 5 lần, hãy chờ một giờ.</p>
            </div>
            {purpose === "verify" ? (
              <VerificationCodeInput code={code} onChange={setCode} disabled={busy} />
            ) : (
              <Field className={`${inputClass} text-center font-mono text-2xl tracking-[0.4em]`} label="Mã xác thực 6 số" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required value={code} onChange={(event) => setCode(event.target.value.replace(/[^0-9]/g, "").slice(0, 6))} placeholder="000000" disabled={busy} aria-describedby="email-code-help" />
            )}
            <p id="email-code-help" className="text-xs leading-5 text-neutral-600">Bạn có thể dán toàn bộ mã từ email.</p>
            {purpose === "verify" && !adminTarget && <label className="flex items-center gap-2 text-sm text-navy-800">
              <input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} disabled={busy} />
              Ghi nhớ đăng nhập
            </label>}
            {purpose === "reset" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="relative">
                  <Field className={`${inputClass} pr-14`} label="Mật khẩu mới" name="new_password" type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={8} maxLength={72} required disabled={busy} aria-describedby="reset-password-hint" />
                  <button className="absolute right-1 bottom-1 grid size-10 cursor-pointer place-items-center rounded-sm text-neutral-600 focus-visible:outline-2 focus-visible:outline-navy-600" type="button" aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}</button>
                </div>
                <Field className={inputClass} label="Nhập lại mật khẩu" name="confirm_password" type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={8} maxLength={72} required disabled={busy} />
                <p id="reset-password-hint" className="text-xs leading-5 text-neutral-600 sm:col-span-2">Tối thiểu 8 ký tự. Sau khi đặt lại, hãy dùng mật khẩu mới để đăng nhập lại ở mọi nơi.</p>
              </div>
            )}
          </>
        )}
        {notice && <p role="status" className="rounded-md bg-navy-50 px-4 py-3 text-sm leading-6 text-navy-700">{notice}</p>}
        {error && <p role="alert" className="rounded-md border border-danger-600/20 bg-danger-50 px-4 py-3 text-sm leading-6 text-danger-600">{error}</p>}
        <button className={buttonClass} type="submit" disabled={busy || (phase === "request" && cooldown > 0)}>
          {busy ? <><LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />Đang xử lý…</> : <>{phase === "request" ? "Gửi mã xác thực" : purpose === "verify" ? "Xác thực email và tiếp tục" : "Đặt lại mật khẩu"}<ArrowRight aria-hidden="true" className="size-4" /></>}
        </button>
      </form>
      {phase === "code" && <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <button type="button" className={linkClass} disabled={busy || cooldown > 0} onClick={sendCode}>{cooldown > 0 ? `Gửi lại mã sau ${cooldown}s` : "Gửi lại mã"}</button>
        <button type="button" className={linkClass} disabled={busy} onClick={() => {
          if (purpose === "verify") {
            router.push(`/sign-in?${new URLSearchParams({ next })}`);
            return;
          }
          setPhase("request"); setCode(""); setError(""); setNotice("");
        }}>Dùng email khác</button>
      </div>}
      {phase === "request" && cooldown > 0 && <p role="status" className="mt-3 text-sm text-neutral-600">Bạn có thể gửi lại sau {cooldown}s.</p>}
      <div className="mt-2 text-center"><Link className={linkClass} href={{ pathname: "/sign-in", query: { next } }}>Quay lại đăng nhập</Link></div>
    </div>
  );
}
