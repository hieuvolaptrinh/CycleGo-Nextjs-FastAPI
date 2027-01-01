"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { AlertTriangle, LoaderCircle } from "lucide-react";
import { AdminAccess, AdminAccessDenied } from "../auth/admin-access";
import { AdminFrame } from "./admin-frame";
import { EmptyState, StoreButton, storeButtonVariants } from "@/components/storefront";
import { getSessionId, subscribeToAuthChanges } from "@/lib/auth-session";
import { clearSession, signOut } from "@/lib/storefront/store";
import {
  adminSignInUrl,
  checkAdminAccess,
  type AdminAccessResult,
} from "@/lib/session";
import { cn } from "@/lib/utils";

type GuardState = { status: "loading" } | AdminAccessResult;

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [guard, setGuard] = useState<GuardState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const leaving = useRef(false);
  const wasAuthorized = useEffectEvent(() => guard.status === "authorized");

  // Reset sign-out guards when Next.js hides or unmounts the admin shell so a
  // subsequent sign-in re-enters /admin cleanly without needing a full reload.
  useEffect(() => {
    return () => {
      leaving.current = false;
      setSigningOut(false);
      setSignOutError("");
    };
  }, []);

  useEffect(() => {
    if (signingOut) return;
    let active = true;
    let checking = false;
    let revision = 0;
    let timer: number | undefined;

    function redirect(reason: "missing" | "expired") {
      active = false;
      clearSession();
      setGuard({ status: "unauthenticated", reason });
      router.replace(adminSignInUrl(pathname + window.location.search + window.location.hash, reason));
    }

    async function verifySession() {
      if (!active || checking || leaving.current) return;
      const current = ++revision;
      const sessionId = getSessionId();
      checking = true;
      window.clearTimeout(timer);
      const result = await checkAdminAccess();
      if (!active || current !== revision || leaving.current) return;
      checking = false;
      if (sessionId !== getSessionId()) {
        accountChanged();
        return;
      }
      if (result.status === "unauthenticated") {
        redirect(wasAuthorized() ? "expired" : result.reason);
        return;
      }
      setGuard(result);
      if (result.status === "authorized") {
        timer = window.setTimeout(verifySession, result.recheckAfterMs ?? 60_000);
      }
    }

    function accountChanged() {
      if (!active || leaving.current) return;
      checking = false;
      setGuard({ status: "loading" });
      void verifySession();
    }

    const unsubscribe = subscribeToAuthChanges(accountChanged);
    window.addEventListener("focus", verifySession);
    void verifySession();
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener("focus", verifySession);
      unsubscribe();
    };
  }, [attempt, pathname, router, signingOut]);

  async function handleSignOut() {
    leaving.current = true;
    setSigningOut(true);
    setSignOutError("");
    try {
      const { revoked } = await signOut();
      setGuard({ status: "unauthenticated", reason: "missing" });
      const reason = revoked ? undefined : "logout-unconfirmed";
      if (guard.status === "forbidden") {
        router.replace(adminSignInUrl(pathname + window.location.search + window.location.hash, reason));
      } else {
        router.replace(reason ? `/sign-in?reason=${reason}` : "/sign-in");
      }
    } catch {
      leaving.current = false;
      setSignOutError("Không thể đăng xuất. Vui lòng thử lại.");
      setSigningOut(false);
    }
  }

  if (guard.status === "loading" || guard.status === "unauthenticated") {
    return (
      <div className="grid min-h-dvh place-items-center bg-bg-subtle px-4">
        <p role="status" className="flex items-center gap-3 text-body-sm text-fg-muted">
          <LoaderCircle aria-hidden className="size-5 animate-spin text-brand-700" />
          {guard.status === "unauthenticated" ? "Đang chuyển đến trang đăng nhập…" : "Đang kiểm tra quyền quản trị…"}
        </p>
      </div>
    );
  }

  if (guard.status === "forbidden") {
    return (
      <AdminAccess>
        <AdminAccessDenied
          email={guard.user.email || "Tài khoản CycleGo"}
          signingOut={signingOut}
          error={signOutError}
          onSignOut={handleSignOut}
        />
      </AdminAccess>
    );
  }

  if (guard.status === "error") {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-bg-subtle px-4 py-12 text-fg">
        <div role="alert" className="w-full max-w-lg wrap-anywhere">
          <EmptyState
            icon={<AlertTriangle aria-hidden="true" className="size-8 text-warning-600" />}
            title="Không thể tải phiên quản trị"
            description={guard.message}
          >
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
              <StoreButton
                variant="primary"
                size="md"
                onClick={() => {
                  setGuard({ status: "loading" });
                  setAttempt((value) => value + 1);
                }}
              >
                Thử lại
              </StoreButton>
              <Link
                href={adminSignInUrl(pathname)}
                className={cn(storeButtonVariants({ variant: "secondary", size: "md" }))}
              >
                Đi tới đăng nhập
              </Link>
            </div>
          </EmptyState>
        </div>
      </main>
    );
  }

  return (
    <AdminFrame
      pathname={pathname}
      user={guard.user}
      signingOut={signingOut}
      signOutError={signOutError}
      onSignOut={handleSignOut}
    >
      {children}
    </AdminFrame>
  );
}
