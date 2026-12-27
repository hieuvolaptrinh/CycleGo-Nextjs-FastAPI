const fallbackPath = "/";
const internalOrigin = "https://cyclego.invalid";

export function safeReturnPath(value: string | null) {
  if (!value?.startsWith("/") || value.startsWith("//")) return fallbackPath;

  try {
    const rawPath = decodeURIComponent(value.split(/[?#]/, 1)[0]);
    if (rawPath.startsWith("//") || rawPath.includes("\\")) return fallbackPath;

    const target = new URL(value, internalOrigin);
    const pathname = decodeURIComponent(target.pathname);
    if (
      target.origin !== internalOrigin ||
      pathname.startsWith("//") ||
      pathname.includes("\\") ||
      /^\/(?:sign-(?:in|up)|verify-email|forgot-password|auth\/callback|admin\/sign-in)\/?$/i.test(pathname)
    ) {
      return fallbackPath;
    }

    if (/^\/account\/?$/i.test(pathname)) return fallbackPath;
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return fallbackPath;
  }
}

export const oauthAttemptKey = "cyclego.oauth-attempt";
export type OAuthAttempt = { provider: "google" | "facebook"; next: string; startedAt: number; rememberMe?: boolean };

export function readOAuthAttempt(value: string | null, now = Date.now()): OAuthAttempt | null {
  try {
    const attempt = JSON.parse(value ?? "null");
    if (!attempt || !["google", "facebook"].includes(attempt.provider)
        || typeof attempt.startedAt !== "number" || !Number.isFinite(attempt.startedAt)
        || attempt.startedAt > now || now - attempt.startedAt > 10 * 60_000) return null;
    return { provider: attempt.provider, startedAt: attempt.startedAt,
      ...(attempt.rememberMe === true ? { rememberMe: true } : {}),
      next: safeReturnPath(typeof attempt.next === "string" ? attempt.next : null) };
  } catch {
    return null;
  }
}
