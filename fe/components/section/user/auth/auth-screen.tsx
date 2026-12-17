"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Bike, MapPin, Package, ShieldCheck } from "lucide-react";
import { useShop } from "@/lib/storefront/store";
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
  const { ready, state, signIn } = useShop();
  const next = safeReturnPath(useSearchParams().get("next"));
  const router = useRouter();
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready) return;

    const form = new FormData(event.currentTarget);
    const email = fieldValue(form, "email").toLowerCase();
    const activeProfile = state.profile?.email.toLowerCase() === email ? state.profile : null;
    const name = isSignUp
      ? fieldValue(form, "name")
      : activeProfile?.name || email.split("@")[0].replace(/[._+-]+/g, " ").trim() || email;

    if (!name) {
      setError("Enter your full name to continue.");
      return;
    }

    signIn({ name, email, phone: isSignUp ? fieldValue(form, "phone") || undefined : activeProfile?.phone });
    router.replace(next);
  }

  return (
    <>
      <form className="mt-7 space-y-4" onSubmit={submit} aria-describedby="demo-sign-in-note">
        {isSignUp && <Field label="Full name" name="name" autoComplete="name" maxLength={100} required />}
        <Field label="Email address" name="email" type="email" autoComplete="email" maxLength={254} required />
        {isSignUp && <Field label="Phone number (optional)" name="phone" type="tel" autoComplete="tel" maxLength={32} />}
        <Field
          label="Password"
          type="password"
          autoComplete={isSignUp ? "new-password" : "current-password"}
          minLength={8}
          required
        />
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={!ready} className={`${primaryAction} w-full`}>
          {isSignUp ? "Create account" : "Sign in"}
          <ArrowRight aria-hidden="true" className="size-4" />
        </button>
      </form>

      <p id="demo-sign-in-note" className="mt-4 flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs leading-5 text-emerald-900">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        This is a demo. Use a sample email and a made-up password of at least 8 characters.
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
