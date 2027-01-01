"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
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
import { AuthBanner } from "./auth-banner";
import styles from "./journey.module.css";

const authLink = "cursor-pointer inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-navy-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-700";
const authInput = "h-12 rounded-md border-neutral-200 bg-neutral-0 px-3.5 text-base text-navy-900 placeholder:text-neutral-400 focus-visible:border-navy-600 focus-visible:ring-navy-200/40";
const serverToken = () => null;

export function AuthScreen({ mode }: { mode: "sign-in" | "sign-up" | "verify-email" | "forgot-password" }) {
  const isSignUp = mode === "sign-up";
  const usesEmailCode = mode === "verify-email" || mode === "forgot-password";
  const title = { "sign-in": "Chào mừng trở lại", "sign-up": "Tạo tài khoản", "verify-email": "Xác thực email", "forgot-password": "Quên mật khẩu" }[mode];
  const description = { "sign-in": "Đăng nhập để tiếp tục hành trình của bạn.", "sign-up": "Đăng ký và xác thực email để bắt đầu.", "verify-email": "Dùng mã 6 số để xác thực địa chỉ email của bạn.", "forgot-password": "Nhận mã qua email để đặt lại mật khẩu." }[mode];

  return (
    <main lang="vi" className="flex min-h-svh flex-1 flex-col bg-neutral-0 text-navy-900">
      <div className="flex flex-1 flex-col">
        <div className="grid flex-1 lg:grid-cols-[minmax(0,52fr)_minmax(0,48fr)]">
          <AuthBanner />
          <section key={mode} aria-labelledby="auth-title" className={`mx-auto w-full min-w-0 max-w-[30rem] self-center px-4 py-4 sm:px-7 sm:py-6 lg:py-8 ${styles.form}`}>
            <Link href="/" className={`${authLink} mb-4 text-neutral-600`}>
              <ArrowLeft aria-hidden="true" className="size-4" /> Về cửa hàng
            </Link>
            <h1 id="auth-title" className="text-3xl font-semibold tracking-[-0.02em] sm:text-[2rem] sm:leading-tight">{title}</h1>
            <p className="mt-2 text-[0.9375rem] leading-6 text-neutral-600">{description}</p>
            <Suspense fallback={<p role="status" className="mt-8 text-sm text-neutral-600">Đang tải biểu mẫu…</p>}>
              {usesEmailCode
                ? <EmailCodeForm key={mode} purpose={mode === "verify-email" ? "verify" : "reset"} />
                : <AuthForm key={mode} isSignUp={isSignUp} />}
            </Suspense>
          </section>
        </div>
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
  const formRef = useRef<HTMLFormElement>(null);
  const { showSuccess, redirecting } = useAuthSuccess();
  const isSubmitting = submitting || redirecting;
  const checkingSession = !isSignUp && Boolean(sessionId) && failedSessionCheck !== sessionId && !isSubmitting;

  useEffect(() => {
    const form = formRef.current;
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setIsSubmitting(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      form?.reset();
      setIsSubmitting(false);
      setError("");
      setConfirmPasswordError("");
      setShowPassword(false);
      setShowConfirmPassword(false);
      setRememberMe(false);
      setFailedSessionCheck(null);
    };
  }, [checkingSession]);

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
      <div className="mt-3 grid grid-cols-2 gap-2 lg:mt-4" role="group" aria-label={isSignUp ? "Đăng ký bằng mạng xã hội" : "Đăng nhập bằng mạng xã hội"}>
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
      <div className="my-2 flex items-center gap-3 text-xs text-neutral-600 lg:my-3"><span className="h-px flex-1 bg-neutral-200" /><span>hoặc tiếp tục bằng email</span><span className="h-px flex-1 bg-neutral-200" /></div>
      <form ref={formRef} className={isSignUp ? "grid gap-2 sm:grid-cols-2 sm:gap-3" : "space-y-2 lg:space-y-3"} onSubmit={submit} aria-busy={isSubmitting}>
        {reason === "password-reset" && <p role="status" className="rounded-md bg-navy-50 px-4 py-3 text-sm leading-6 text-navy-700">Đã đặt lại mật khẩu. Vui lòng đăng nhập bằng mật khẩu mới.</p>}
        {reason === "expired" && <p role="status" className="rounded-md border border-brand-200 bg-brand-50 px-4 py-3 text-sm leading-6 text-brand-900">Bạn cần đăng nhập lại để tiếp tục.</p>}
        {reason === "logout-unconfirmed" && <p role="status" className="rounded-md bg-navy-50 px-4 py-3 text-sm leading-6 text-navy-700">Bạn đã đăng xuất trong trình duyệt này. CycleGo chưa kiểm tra được việc đăng xuất đã hoàn tất hay chưa.</p>}
        {isSignUp && <Field className={authInput} label="Họ và tên" name="full_name" placeholder="Nguyễn Minh Anh" autoComplete="name" maxLength={100} required />}
        {isSignUp && <Field className={authInput} label="Số điện thoại" name="phone_number" type="tel" placeholder="090 123 4567" autoComplete="tel" maxLength={30} required />}
        <div className={isSignUp ? "sm:col-span-2" : undefined}>
          <Field className={authInput} label="Email" name="email" type="email" placeholder="ban@example.com" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254} required />
        </div>
        <div className="min-w-0">
          <div className="relative">
            <Field
              className={`${authInput} pr-14`}
              label="Mật khẩu"
              name="password"
              type={showPassword ? "text" : "password"}
              placeholder={isSignUp ? "Tạo mật khẩu" : "Nhập mật khẩu"}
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
          {isSignUp && <p id="password-hint" className="mt-2 text-xs leading-5 text-neutral-600">Tối thiểu 8 ký tự.</p>}
        </div>
        {isSignUp && <div>
          <div className="relative">
            <Field
              className={`${authInput} pr-14`}
              label="Nhập lại mật khẩu"
              name="confirm_password"
              type={showConfirmPassword ? "text" : "password"}
              placeholder="Nhập lại"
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
        {!isSignUp && <div className="flex flex-wrap items-center justify-between gap-x-3">
          {!adminTarget && <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-navy-800">
            <input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} disabled={isSubmitting} />
            Ghi nhớ đăng nhập
          </label>}
          <Link className={authLink} href={{ pathname: "/forgot-password", query: { next } }}>Quên mật khẩu?</Link>
        </div>}
        <button type="submit" disabled={!ready || isSubmitting} className="cursor-pointer inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-brand-600 px-5 py-3 text-sm font-bold text-navy-900 motion-safe:transition-colors enabled:hover:bg-brand-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:bg-brand-100 disabled:text-navy-700 sm:col-span-2">
          {isSubmitting ? (
            <span role="status" className="inline-flex items-center gap-2">
              <LoaderCircle aria-hidden="true" className="size-4 shrink-0 animate-spin motion-reduce:animate-none" />
              {isSignUp ? "Đang xử lý…" : "Đang mở khóa hành trình…"}
            </span>
          ) : <>{isSignUp ? "Đăng ký" : "Đăng nhập"}<ArrowRight aria-hidden="true" className="size-4" /></>}
        </button>
        {error && <p role="alert" className="rounded-md border border-danger-600/20 bg-danger-50 px-4 py-3 text-sm leading-6 text-danger-600 sm:col-span-2">{error}</p>}
      </form>
      <p className="mt-2 text-center text-sm text-neutral-600">
        {isSignUp ? "Bạn đã có tài khoản?" : "Bạn mới đến CycleGo?"}{" "}
        <Link className={authLink} href={{ pathname: isSignUp ? "/sign-in" : "/sign-up", query: { next } }}>
          {isSignUp ? "Đăng nhập" : "Đăng ký ngay"}
        </Link>
      </p>
    </>
  );
}
