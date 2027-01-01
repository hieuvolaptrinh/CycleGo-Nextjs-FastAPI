"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { getAccessToken } from "@/lib/auth-session";

const notificationDuration = 2500;
let pendingNotice: { pathname: string; message: string; signedIn: boolean; expiresAt: number } | null = null;

export function useAuthSuccess(message = "Đăng nhập thành công", signedIn = true) {
  const router = useRouter();
  const [redirecting, setRedirecting] = useState(false);

  // Next.js Cache Components preserves visited routes in hidden Activity trees;
  // clear the redirect lock on hide/unmount so returning after sign-out stays interactive.
  useEffect(() => () => setRedirecting(false), []);

  const showSuccess = useCallback((destination: string) => {
    const pathname = new URL(destination, window.location.origin).pathname;
    if (pathname === window.location.pathname) {
      pendingNotice = null;
      router.replace(destination);
      toast.success(message, { duration: notificationDuration });
      return;
    }

    pendingNotice = {
      pathname,
      message,
      signedIn,
      expiresAt: Date.now() + 30_000,
    };
    setRedirecting(true);
    router.replace(destination);
  }, [message, router, signedIn]);

  return { showSuccess, redirecting };
}

export function AuthSuccessNotice() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pendingNotice) return;
    if (pendingNotice.expiresAt < Date.now() || Boolean(getAccessToken()) !== pendingNotice.signedIn) {
      pendingNotice = null;
      return;
    }
    if (pendingNotice.pathname !== pathname) return;

    const { message } = pendingNotice;
    pendingNotice = null;
    toast.success(message, { duration: notificationDuration });
  }, [pathname]);

  return null;
}
