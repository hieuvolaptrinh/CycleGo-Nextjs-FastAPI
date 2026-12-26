"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, LoaderCircle } from "lucide-react";
import { exchangeOAuthCode } from "@/lib/api/auth";
import { startSession } from "@/lib/storefront/store";
import { oauthAttemptKey, readOAuthAttempt } from "./return-path";
import { useAuthSuccess } from "./use-auth-success";

export function OAuthCallback() {
  const { showSuccess } = useAuthSuccess();
  const started = useRef(false);
  const [error, setError] = useState("");
  const [next, setNext] = useState("/");

  useEffect(() => {
    // Strict Mode may run effects twice; the exchange code must only be sent once.
    if (started.current) return;
    started.current = true;
    async function complete() {
      await Promise.resolve();
      const params = new URLSearchParams(window.location.hash.slice(1));
      window.history.replaceState(null, "", window.location.pathname);
      try {
        const attempt = readOAuthAttempt(window.sessionStorage.getItem(oauthAttemptKey));
        window.sessionStorage.removeItem(oauthAttemptKey);
        if (!attempt) throw new Error("Phiên đăng nhập không còn hợp lệ. Vui lòng bắt đầu lại.");
        setNext(attempt.next);
        if (params.has("error")) throw new Error(params.get("error") === "access_denied"
          ? "Bạn đã hủy cấp quyền đăng nhập. Bạn có thể thử lại hoặc đăng nhập bằng email."
          : "Nhà cung cấp chưa thể hoàn tất đăng nhập. Vui lòng thử lại.");
        const code = params.get("code");
        if (!code || code.length > 128 || params.get("provider") !== attempt.provider) {
          throw new Error("Phản hồi đăng nhập không hợp lệ. Vui lòng bắt đầu lại.");
        }
        const response = await exchangeOAuthCode(attempt.provider, code);
        startSession(response);
        showSuccess(attempt.next);
      } catch (cause) {
        setError(cause instanceof Error && cause.name !== "ApiRequestError"
          ? cause.message : "Không thể hoàn tất đăng nhập. Mã có thể đã hết hạn hoặc máy chủ chưa sẵn sàng. Vui lòng thử lại.");
      }
    }
    void complete();
  }, [showSuccess]);

  return (
    <main lang="vi" className="grid flex-1 place-items-center bg-bg-subtle px-4 py-16">
      <section className="w-full max-w-md rounded-lg border border-neutral-200 bg-neutral-0 p-8 text-center text-navy-900">
        {!error && <LoaderCircle aria-hidden="true" className="mx-auto mb-5 size-8 animate-spin text-brand-700 motion-reduce:animate-none" />}
        <h1 className="text-2xl font-bold">{error ? "Chưa thể đăng nhập" : "Đang hoàn tất đăng nhập"}</h1>
        <p role={error ? "alert" : "status"} className="mt-3 text-sm leading-6 text-neutral-600">{error || "Vui lòng chờ trong khi CycleGo xác nhận tài khoản của bạn."}</p>
        {error && <Link href={{ pathname: "/sign-in", query: { next } }} className="cursor-pointer mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-brand-600 px-5 text-sm font-bold text-navy-900 hover:bg-brand-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-700"><ArrowLeft aria-hidden="true" className="size-4" /> Quay lại đăng nhập</Link>}
      </section>
    </main>
  );
}
