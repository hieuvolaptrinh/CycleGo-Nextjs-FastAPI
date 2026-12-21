"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Bike, MapPin, Package, ShieldCheck } from "lucide-react";
import { signInWithApi, signUpWithApi } from "@/lib/api/auth";
import { ApiRequestError } from "@/lib/api/client";
import { startSession, useShop } from "@/lib/storefront/store";
import { Field, fieldValue, primaryAction, textAction } from "./form-ui";
import { safeReturnPath } from "./return-path";

export function AuthScreen({ mode }: { mode: "sign-in" | "sign-up" }) {
  const isSignUp = mode === "sign-up";

  return (
    <main className="bg-zinc-50 px-4 py-8 text-zinc-900 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className={`${textAction} mb-5`}>
          <ArrowLeft aria-hidden="true" className="size-4" /> Back to store
        </Link>
        <div className="grid overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm md:grid-cols-[0.95fr_1.05fr]">
          <aside className="hidden flex-col justify-between gap-16 bg-emerald-950 p-10 text-white md:flex lg:p-12">
            <div>
              <div className="mb-8 grid size-12 place-items-center rounded-2xl bg-white/10 text-emerald-100">
                <Bike aria-hidden="true" className="size-6" />
              </div>
              <p className="max-w-xs text-3xl font-semibold tracking-tight">Your CycleGo account</p>
            </div>
            <ul className="space-y-4 border-t border-emerald-800 pt-6 text-sm text-emerald-50">
              <li className="flex items-center gap-3"><Package aria-hidden="true" className="size-5 text-emerald-300" /> Track your orders</li>
              <li className="flex items-center gap-3"><MapPin aria-hidden="true" className="size-5 text-emerald-300" /> Reuse your delivery addresses</li>
            </ul>
          </aside>

          <section className="min-w-0 px-6 py-8 sm:p-10 lg:p-12">
            <h1 className="text-3xl font-semibold tracking-tight text-emerald-950">
              {isSignUp ? "Create your account" : "Sign in"}
            </h1>
            <p className="mt-2 text-sm leading-6 text-zinc-600">
              {isSignUp ? "Set up your CycleGo profile to get started." : "Access your profile, addresses, and orders."}
            </p>
            <Suspense fallback={<p role="status" className="mt-8 text-sm text-zinc-600">Loading account form…</p>}>
              <AuthForm isSignUp={isSignUp} />
            </Suspense>
          </section>
        </div>
      </div>
    </main>
  );
}

function AuthForm({ isSignUp }: { isSignUp: boolean }) {
  const { ready } = useShop();
  const searchParams = useSearchParams();
  const next = safeReturnPath(searchParams.get("next"));
  const reason = isSignUp ? null : searchParams.get("reason");
  const router = useRouter();
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || isSubmitting) return;

    const form = new FormData(event.currentTarget);
    const email = fieldValue(form, "email").toLowerCase();
    const password = String(form.get("password") ?? "");
    setError("");
    setIsSubmitting(true);
    try {
      const response = isSignUp
        ? await signUpWithApi({
            fullName: fieldValue(form, "full_name"),
            email,
            password,
            phoneNumber: fieldValue(form, "phone_number"),
          })
        : await signInWithApi(email, password);
      startSession(response);
      router.replace(next);
    } catch (requestError) {
      setError(
        requestError instanceof ApiRequestError
          ? requestError.message
          : "Không thể đăng nhập. Hãy thử lại.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <form className="mt-7 space-y-4" onSubmit={submit}>
        {reason === "expired" && <p role="status" className="text-sm text-zinc-700">Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.</p>}
        {reason === "logout-unconfirmed" && <p role="status" className="text-sm text-zinc-700">Đã đăng xuất trên trình duyệt này. Chưa xác nhận được việc thu hồi phiên trên máy chủ.</p>}
        {isSignUp && <Field label="Full name" name="full_name" autoComplete="name" maxLength={100} required />}
        <Field label="Email address" name="email" type="email" autoComplete="email" maxLength={254} required />
        {isSignUp && <Field label="Phone number" name="phone_number" type="tel" autoComplete="tel" maxLength={30} required />}
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete={isSignUp ? "new-password" : "current-password"}
          minLength={isSignUp ? 8 : 6}
          required
        />
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={!ready || isSubmitting} className={`${primaryAction} w-full`}>
          {isSubmitting ? "Please wait…" : isSignUp ? "Create account" : "Sign in"}
          <ArrowRight aria-hidden="true" className="size-4" />
        </button>
      </form>

      <p className="mt-4 flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs leading-5 text-emerald-900">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        Your sign-in keeps the cart attached to your account across browser sessions.
      </p>
      <p className="mt-6 border-t border-zinc-100 pt-5 text-sm text-zinc-600">
        {isSignUp ? "Already have an account?" : "New to CycleGo?"}{" "}
        <Link className={textAction} href={{ pathname: isSignUp ? "/sign-in" : "/sign-up", query: { next } }}>
          {isSignUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </>
  );
}
