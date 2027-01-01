export const SESSION_COOKIE_NAME = "cyclego_refresh";
export const SESSION_COOKIE_PATH = "/api/session";

/**
 * Rewrite an upstream backend `Set-Cookie` header for the Next.js `/api/session` proxy.
 * - Scopes `Path=/api` to `Path=/api/session`.
 * - Enforces `; Secure` on HTTPS origins.
 * - Strips `; Secure` on plain HTTP origins (e.g., local dev connected to an HTTPS API)
 *   so browsers such as Safari or LAN HTTP origins persist the refresh cookie.
 */
export function rewriteSessionSetCookie(rawCookie: string, secure: boolean): string {
  const scoped = rawCookie.replace(/;\s*Path=\/api(?=;|$)/i, `; Path=${SESSION_COOKIE_PATH}`);
  if (secure) {
    return /;\s*Secure(?=;|$)/i.test(scoped) ? scoped : `${scoped}; Secure`;
  }
  return scoped.replace(/;\s*Secure(?=;|$)/gi, "");
}
