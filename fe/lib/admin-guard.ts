import type { AuthUser } from "./types";

export const ADMIN_DEFAULT_PATH = "/admin";

export type AdminAccessReason = "missing" | "expired";

export type AdminAccessResult =
  | { status: "authorized"; user: AuthUser; recheckAfterMs?: number }
  | { status: "unauthenticated"; reason: AdminAccessReason }
  | { status: "forbidden"; user: AuthUser }
  | { status: "error"; message: string };

const INTERNAL_ORIGIN = "https://cyclego.invalid";

/**
 * Validate and normalize redirect targets inside `/admin` to prevent open redirects
 * and `/admin/sign-in` redirect loops.
 */
export function safeAdminReturnPath(value: string | null | undefined): string {
  if (!value?.startsWith("/") || value.startsWith("//")) {
    return ADMIN_DEFAULT_PATH;
  }

  try {
    const rawPath = value.split(/[?#]/, 1)[0];
    const decodedRaw = decodeURIComponent(rawPath);
    if (/%2f/i.test(rawPath) || decodedRaw.includes("//") || decodedRaw.includes("\\")) {
      return ADMIN_DEFAULT_PATH;
    }

    const target = new URL(value, INTERNAL_ORIGIN);
    const pathname = decodeURIComponent(target.pathname);
    if (
      target.origin !== INTERNAL_ORIGIN ||
      pathname.includes("//") ||
      pathname.includes("\\") ||
      (target.pathname !== "/admin" && !target.pathname.startsWith("/admin/")) ||
      /^\/admin\/sign-in\/?$/i.test(pathname)
    ) {
      return ADMIN_DEFAULT_PATH;
    }

    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return ADMIN_DEFAULT_PATH;
  }
}

export function isAdminPath(path: string): boolean {
  return path === "/admin" || /^\/admin[/?#]/.test(path);
}

/**
 * Resolve the destination after sign-in using the server-verified user role.
 * Admin accounts always route to `/admin` (preserving valid `/admin/...` targets);
 * customer accounts keep their storefront destination (or `/admin` when they came
 * from an admin URL so `AdminShell` displays the explicit access-denied state).
 */
export function postSignInPath(role: string | null | undefined, next: string): string {
  if (role === "admin") {
    return isAdminPath(next) ? safeAdminReturnPath(next) : ADMIN_DEFAULT_PATH;
  }
  return next || "/";
}

export function adminSignInUrl(next?: string | null, reason?: string | null): string {
  const params = new URLSearchParams({ next: safeAdminReturnPath(next) });
  if (reason === "expired" || reason === "logout-unconfirmed") params.set("reason", reason);
  return `/sign-in?${params}`;
}

// Only schedule a recheck from exp. FastAPI verifies the session and supplies the role.
export function sessionRecheckDelay(token: string, now = Date.now()): number {
  const maxDelay = 5 * 60_000;
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(payload));
    if (typeof exp === "number") return Math.max(1000, Math.min(exp * 1000 - now, maxDelay));
  } catch {
    // An opaque token can still be checked through /auth/me.
  }
  return maxDelay;
}

/**
 * Evaluate whether the current session can access `/admin` routes.
 * Only users whose verified DB role is `"admin"` are authorized.
 */
export function evaluateAdminAccess(
  user: AuthUser | null,
  error?: { status?: number; message?: string } | null,
): AdminAccessResult {
  if (error) {
    if (error.status === 401 || error.status === 403) {
      return { status: "unauthenticated", reason: "expired" };
    }
    return {
      status: "error",
      message: error.message || "Không thể xác minh phiên đăng nhập. Vui lòng thử lại.",
    };
  }

  if (!user) {
    return { status: "unauthenticated", reason: "missing" };
  }

  if (user.role !== "admin") {
    return { status: "forbidden", user };
  }

  return { status: "authorized", user };
}
