"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Bike, Eye, EyeOff, LoaderCircle, MapPin, Package, ShieldCheck } from "lucide-react";
import { getCurrentUser, oauthLoginUrl, requestEmailCode, signInWithApi, signUpWithApi, type OAuthProvider } from "@/lib/api/auth";
import { ApiRequestError } from "@/lib/api/client";
import { postSignInPath } from "@/lib/admin-guard";
import { getAccessToken, getSessionId, isCurrentSession, subscribeToAuthChanges } from "@/lib/auth-session";
import { clearSession, useShop } from "@/lib/storefront/store";
import { Field, fieldValue } from "./form-ui";
import { safeReturnPath, oauthAttemptKey } from "./return-path";
import { EmailCodeForm } from "./email-code-form";
import { authErrorMessage } from "./auth-errors";
import { useAuthSuccess } from "./use-auth-success";

const authLink = "cursor-pointer inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-navy-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-700";
const authInput = "h-12 rounded-md border-neutral-200 bg-neutral-0 px-3.5 text-base text-navy-900 placeholder:text-neutral-400 focus-visible:border-navy-600 focus-visible:ring-navy-200/40";
const serverToken = () => null;

export function AuthScreen({ mode }: { mode: "sign-in" | "sign-up" | "verify-email" | "forgot-password" }) {
  const isSignUp = mode === "sign-up";
  const title = { "sign-in": "Chào mừng trở lại", "sign-up": "Tạo tài khoản", "verify-email": "Xác thực email", "forgot-password": "Quên mật khẩu" }[mode];
  const description = { "sign-in": "Đăng nhập để tiếp tục hành trình của bạn.", "sign-up": "Đăng ký và xác thực email để bắt đầu.", "verify-email": "Nhập mã 6 số được gửi đến email của bạn.", "forgot-password": "Nhận mã qua email để đặt lại mật khẩu của bạn." }[mode];

  return (
    <main lang="vi" className="flex-1 bg-bg-subtle px-4 pt-4 pb-10 text-navy-900 sm:px-6 sm:pt-6 sm:pb-16 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <Link href="/" className={`${authLink} mb-4 text-neutral-600 sm:mb-6`}>
          <ArrowLeft aria-hidden="true" className="size-4" /> Về cửa hàng
        </Link>
        <div className="grid overflow-hidden rounded-lg border border-neutral-200 bg-neutral-0 lg:grid-cols-2">
          <aside className="flex min-w-0 flex-col bg-navy-900 text-neutral-0">
            <div className="relative hidden min-h-60 flex-1 lg:block">
              <Image src="/images/cyclego/hero.webp" alt="Xe đạp gravel trên cung đường núi" fill preload sizes="(min-width: 1280px) 608px, 50vw" className="object-cover object-[65%_center]" />
              <span className="absolute top-6 left-6 inline-flex items-center gap-2 rounded-md bg-navy-900 px-3 py-2 text-xs font-semibold tracking-wide">
                <Bike aria-hidden="true" className="size-4 text-brand-400" /> CYCLEGO · CÙNG BẠN TRÊN MỌI CUNG ĐƯỜNG
              </span>
            </div>
            <div className="px-6 py-7 sm:px-9 lg:p-10">
              <p className="mb-3 text-xs font-semibold tracking-[0.18em] text-brand-400 uppercase">Hành trình của bạn, cùng CycleGo</p>
              <h2 className="max-w-sm text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
                {isSignUp ? "Cung đường mới. Đồng hành mới." : "Sẵn sàng cho chuyến đi tiếp theo?"}
              </h2>
              <p className="mt-3 max-w-sm text-sm leading-6 text-navy-200">Một tài khoản để chọn chiếc xe yêu thích và quản lý mọi đơn hàng của bạn.</p>
              <ul className="mt-6 hidden gap-4 border-t border-neutral-0/15 pt-5 text-sm text-navy-100 sm:grid">
                <li className="flex items-center gap-3"><Package aria-hidden="true" className="size-4 shrink-0 text-brand-400" /> Theo dõi đơn hàng dễ dàng</li>
                <li className="flex items-center gap-3"><MapPin aria-hidden="true" className="size-4 shrink-0 text-brand-400" /> Lưu địa chỉ cho lần mua tiếp theo</li>
              </ul>
            </div>
          </aside>
          <section aria-labelledby="auth-title" className="min-w-0 px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12">
            <p className="mb-2 text-xs font-semibold tracking-[0.16em] text-neutral-600 uppercase">Tài khoản CycleGo</p>
            <h1 id="auth-title" className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
            <p className="mt-3 text-sm leading-6 text-neutral-600">
              {description}
            </p>
            <Suspense fallback={<p role="status" className="mt-8 text-sm text-neutral-600">Đang tải biểu mẫu…</p>}>
              {mode === "verify-email" || mode === "forgot-password"
                ? <EmailCodeForm key={mode} purpose={mode === "verify-email" ? "verify" : "reset"} />
                : <AuthForm key={mode} isSignUp={isSignUp} />}
            </Suspense>
          </section>
        </div>
        <p className="mt-5 text-center text-xs leading-5 text-neutral-600">Xe đạp thể thao và phụ kiện cho mọi cung đường.</p>
      </div>
    </main>
  );
}

function AuthForm({ isSignUp }: { isSignUp: boolean }) {
  const { ready } = useShop();
  const sessionId = useSyncExternalStore(subscribeToAuthChanges, getSessionId, serverToken);
  const searchParams = useSearchParams();
  const next = safeReturnPath(searchParams.get("next"));
  const adminTarget = next === "/admin" || /^\/admin[/?#]/.test(next);
  const [rememberMe, setRememberMe] = useState(false);
  const remember = rememberMe && !adminTarget;
  const reason = isSignUp ? null : searchParams.get("reason");
  const router = useRouter();
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [confirmPasswordError, setConfirmPasswordError] = useState("");
  const [submitting, setIsSubmitting] = useState(false);
  const [failedSessionCheck, setFailedSessionCheck] = useState<string | null>(null);
  const { showSuccess, redirecting } = useAuthSuccess();
  const isSubmitting = submitting || redirecting;
  const checkingSession = !isSignUp && Boolean(sessionId) && failedSessionCheck !== sessionId && !isSubmitting;

  useEffect(() => {
    const token = getAccessToken();
    if (!checkingSession || !token) return;
    let active = true;
    void getCurrentUser(token).then((user) => {
      if (!active || !isCurrentSession(token)) return;
      router.replace(adminTarget && user.role !== "admin" ? "/account" : postSignInPath(user.role, next));
    }).catch((requestError) => {
      if (!active || !isCurrentSession(token)) return;
      if (requestError instanceof ApiRequestError && requestError.code === "SESSION_INVALID") clearSession();
      else setFailedSessionCheck(sessionId);
    });
    return () => { active = false; };
  }, [adminTarget, checkingSession, next, router, sessionId]);

  function socialSignIn(provider: OAuthProvider) {
    if (isSubmitting) return;
    setError("");
    try {
      const url = oauthLoginUrl(provider);
      window.sessionStorage.setItem(oauthAttemptKey, JSON.stringify({ provider, next, rememberMe: remember, startedAt: Date.now() }));
      setIsSubmitting(true);
      window.location.assign(url);
    } catch {
      setIsSubmitting(false);
      setError(`Chưa thể đăng nhập bằng ${provider === "google" ? "Google" : "Facebook"}. Hãy thử lại sau ít phút.`);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || isSubmitting) return;

    const form = new FormData(event.currentTarget);
    const email = fieldValue(form, "email").toLowerCase();
    const password = String(form.get("password") ?? "");
    setError("");
    setConfirmPasswordError("");
    if (isSignUp && password !== String(form.get("confirm_password") ?? "")) {
      setConfirmPasswordError("Mật khẩu xác nhận chưa khớp.");
      (event.currentTarget.elements.namedItem("confirm_password") as HTMLInputElement | null)?.focus();
      return;
    }
    setIsSubmitting(true);
    try {
      if (isSignUp) {
        const delivery = await signUpWithApi({
          fullName: fieldValue(form, "full_name"), email, password,
          phoneNumber: fieldValue(form, "phone_number"),
        });
        router.push(`/verify-email?${new URLSearchParams({ email: delivery.email || email, next, sent: "1", ...(remember ? { remember: "1" } : {}) })}`);
      } else {
        const session = await signInWithApi(email, password, remember);
        showSuccess(postSignInPath(session.user_info.role, next));
      }
    } catch (requestError) {
      if (!isSignUp && requestError instanceof ApiRequestError && requestError.status === 403 && requestError.message === "Email is not verified") {
        // The sign-in API checks the password before exposing this state.
        const query = new URLSearchParams({ email, next, ...(remember ? { remember: "1" } : {}) });
        try {
          const delivery = await requestEmailCode(email, "verify");
          query.set("email", delivery.email || email);
          query.set("sent", "1");
        } catch {
          query.set("delivery", "failed");
        }
        router.push(`/verify-email?${query}`);
      } else {
        setError(authErrorMessage(requestError));
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (checkingSession) return <p role="status" className="mt-8 text-sm text-neutral-600">Đang kiểm tra xem bạn đã đăng nhập chưa…</p>;

  return (
    <>
      <div className="mt-7 grid gap-3 sm:grid-cols-2" aria-label="Đăng nhập bằng mạng xã hội">
        <button type="button" disabled={isSubmitting} onClick={() => socialSignIn("google")} className="cursor-pointer inline-flex min-h-12 items-center justify-center gap-3 rounded-md border border-neutral-200 bg-neutral-0 px-4 text-sm font-semibold text-navy-900 transition-colors hover:border-navy-200 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600 disabled:cursor-wait disabled:opacity-50">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0">
            <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-1.99 3.02v2.52h3.23c1.89-1.74 2.98-4.3 2.98-7.37Z" />
            <path fill="#34A853" d="M12 22.1c2.7 0 4.96-.9 6.62-2.5l-3.23-2.52c-.9.6-2.05.97-3.39.97-2.6 0-4.8-1.76-5.59-4.13H3.08v2.6A10 10 0 0 0 12 22.1Z" />
            <path fill="#FBBC05" d="M6.41 13.92a6.06 6.06 0 0 1 0-3.84v-2.6H3.08a10.1 10.1 0 0 0 0 9.04l3.33-2.6Z" />
            <path fill="#EA4335" d="M12 5.95c1.47 0 2.79.51 3.82 1.51l2.87-2.87A9.62 9.62 0 0 0 12 1.9a10 10 0 0 0-8.92 5.58l3.33 2.6C7.2 7.71 9.4 5.95 12 5.95Z" />
          </svg>
          Google
        </button>
        <button type="button" disabled={isSubmitting} onClick={() => socialSignIn("facebook")} className="cursor-pointer inline-flex min-h-12 items-center justify-center gap-3 rounded-md border border-neutral-200 bg-neutral-0 px-4 text-sm font-semibold text-navy-900 transition-colors hover:border-navy-200 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600 disabled:cursor-wait disabled:opacity-50">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0">
            <circle cx="12" cy="12" r="12" fill="#0866FF" />
            <path fill="#FFFFFF" d="M16.67 15.47 17.2 12h-3.33V9.75c0-.95.47-1.87 1.96-1.87h1.51V4.92s-1.37-.23-2.69-.23c-2.74 0-4.53 1.66-4.53 4.67V12H7.08v3.47h3.04v8.38a12.1 12.1 0 0 0 3.75 0v-8.38h2.8Z" />
          </svg>
          Facebook
        </button>
      </div>
      <div className="my-6 flex items-center gap-4 text-xs text-neutral-600"><span className="h-px flex-1 bg-neutral-200" /><span>hoặc tiếp tục bằng email</span><span className="h-px flex-1 bg-neutral-200" /></div>
      <form className="space-y-5" onSubmit={submit} aria-busy={isSubmitting}>
        {reason === "password-reset" && <p role="status" className="rounded-md bg-navy-50 px-4 py-3 text-sm leading-6 text-navy-700">Đã đặt lại mật khẩu. Vui lòng đăng nhập bằng mật khẩu mới.</p>}
        {reason === "expired" && <p role="status" className="rounded-md border border-brand-200 bg-brand-50 px-4 py-3 text-sm leading-6 text-brand-900">Bạn cần đăng nhập lại để tiếp tục.</p>}
        {reason === "logout-unconfirmed" && <p role="status" className="rounded-md bg-navy-50 px-4 py-3 text-sm leading-6 text-navy-700">Bạn đã đăng xuất trong trình duyệt này. CycleGo chưa kiểm tra được việc đăng xuất đã hoàn tất hay chưa.</p>}
        {isSignUp && <Field className={authInput} label="Họ và tên" name="full_name" placeholder="Nguyễn Minh Anh" autoComplete="name" maxLength={100} required />}
        <Field className={authInput} label="Email" name="email" type="email" placeholder="ban@example.com" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254} required />
        {isSignUp && <Field className={authInput} label="Số điện thoại" name="phone_number" type="tel" placeholder="Nhập số điện thoại của bạn" autoComplete="tel" maxLength={30} required />}
        <div>
          <div className="relative">
            <Field
              className={`${authInput} pr-14`}
              label="Mật khẩu"
              name="password"
              type={showPassword ? "text" : "password"}
              placeholder={isSignUp ? "Tạo mật khẩu của bạn" : "Nhập mật khẩu"}
              autoComplete={isSignUp ? "new-password" : "current-password"}
              minLength={isSignUp ? 8 : 6}
              maxLength={isSignUp ? 72 : undefined}
              onChange={() => setConfirmPasswordError("")}
              aria-describedby={isSignUp ? "password-hint" : undefined}
              required
            />
            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"} aria-pressed={showPassword} className="cursor-pointer absolute right-1 bottom-1 grid size-10 place-items-center rounded-sm text-neutral-600 hover:bg-navy-50 hover:text-navy-900 focus-visible:outline-2 focus-visible:outline-navy-600">
              {showPassword ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
            </button>
          </div>
          {isSignUp && <p id="password-hint" className="mt-2 text-xs leading-5 text-neutral-600">Sử dụng ít nhất 8 ký tự cho mật khẩu.</p>}
        </div>
        {isSignUp && <div>
          <div className="relative">
            <Field
              className={`${authInput} pr-14`}
              label="Xác nhận mật khẩu"
              name="confirm_password"
              type={showConfirmPassword ? "text" : "password"}
              placeholder="Nhập lại mật khẩu của bạn"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              required
              aria-invalid={Boolean(confirmPasswordError) || undefined}
              aria-describedby={confirmPasswordError ? "confirm-password-error" : undefined}
              onChange={() => setConfirmPasswordError("")}
            />
            <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} aria-label={showConfirmPassword ? "Ẩn mật khẩu xác nhận" : "Hiện mật khẩu xác nhận"} aria-pressed={showConfirmPassword} className="cursor-pointer absolute right-1 bottom-1 grid size-10 place-items-center rounded-sm text-neutral-600 hover:bg-navy-50 hover:text-navy-900 focus-visible:outline-2 focus-visible:outline-navy-600">
              {showConfirmPassword ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
            </button>
          </div>
          {confirmPasswordError && <p id="confirm-password-error" role="alert" className="mt-2 text-sm leading-6 text-danger-600">{confirmPasswordError}</p>}
        </div>}
        {!isSignUp && <div className="flex flex-wrap items-center justify-between gap-3">
          {!adminTarget && <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-navy-800">
            <input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} disabled={isSubmitting} />
            Ghi nhớ đăng nhập
          </label>}
          <Link className={authLink} href={{ pathname: "/forgot-password", query: { next } }}>Quên mật khẩu?</Link>
        </div>}
        {error && <p role="alert" className="rounded-md border border-danger-600/20 bg-danger-50 px-4 py-3 text-sm leading-6 text-danger-600">{error}</p>}
        <button type="submit" disabled={!ready || isSubmitting} className="cursor-pointer inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-brand-600 px-5 py-3 text-sm font-bold text-navy-900 transition-colors hover:bg-brand-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-50">
          {isSubmitting ? <><LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" /> Đang xử lý…</> : <>{isSignUp ? "Tạo tài khoản" : "Đăng nhập"}<ArrowRight aria-hidden="true" className="size-4" /></>}
        </button>
      </form>
      <p className="mt-4 flex items-center justify-center gap-2 text-xs leading-5 text-neutral-600">
        <ShieldCheck aria-hidden="true" className="size-4 shrink-0" /> Thông tin đăng nhập của bạn được bảo vệ.
      </p>
      <p className="mt-6 border-t border-neutral-200 pt-5 text-center text-sm text-neutral-600">
        {isSignUp ? "Bạn đã có tài khoản?" : "Bạn mới đến CycleGo?"}{" "}
        <Link className={authLink} href={{ pathname: isSignUp ? "/sign-in" : "/sign-up", query: { next } }}>
          {isSignUp ? "Đăng nhập" : "Đăng ký ngay"}
        </Link>
      </p>
    </>
  );
}
