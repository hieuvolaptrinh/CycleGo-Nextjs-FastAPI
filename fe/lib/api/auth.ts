import { apiRequest, apiUrl, authRequest } from "./client"
import { saveAccessToken, withSessionLock } from "../auth-session"

import type { AuthResponse, AuthUser } from "../types"

export type { AuthUser } from "../types"

export function getCurrentUser(accessToken: string) {
  return apiRequest<AuthUser>("/auth/me", { signal: AbortSignal.timeout(10_000) }, accessToken)
}

export function signOutWithApi(sessionId: string | null) {
  return withSessionLock(() => authRequest<{ signed_out: boolean }>(
    "end-session", { headers: sessionId ? { "X-Session-Id": sessionId } : undefined,
      signal: AbortSignal.timeout(12_000), keepalive: true },
  ))
}

function beginSession(action: string, body: object) {
  return withSessionLock(async () => {
    const result = await authRequest<AuthResponse>(action, {
      body: JSON.stringify(body), signal: AbortSignal.timeout(12_000),
    })
    saveAccessToken(result)
    return result
  })
}

export function signInWithApi(email: string, password: string, rememberMe = false) {
  return beginSession("sign-in", { email, password, remember_me: rememberMe })
}

export function signUpWithApi(input: {
  fullName: string
  email: string
  password: string
  phoneNumber: string
}) {
  const body = new FormData()
  body.set("full_name", input.fullName)
  body.set("email", input.email)
  body.set("password", input.password)
  body.set("phone_number", input.phoneNumber)
  return apiRequest<EmailCodeDelivery>("/auth/sign-up", { method: "POST", body })
}

export type OAuthProvider = "google" | "facebook"

export function oauthLoginUrl(provider: OAuthProvider) {
  return apiUrl(`/auth/oauth/${provider}/login`)
}

export function exchangeOAuthCode(provider: OAuthProvider, code: string, rememberMe = false) {
  return beginSession(`oauth/${provider}/exchange`, { code, remember_me: rememberMe })
}

export type EmailCodeDelivery = { email: string; expires_in: number; resend_after: number }

export function requestEmailCode(email: string, purpose: "verify" | "reset") {
  return apiRequest<EmailCodeDelivery>(purpose === "verify" ? "/auth/resend-verification" : "/auth/forgot-password", {
    method: "POST", body: JSON.stringify({ email }),
  })
}

export function verifyEmail(email: string, code: string, rememberMe = false) {
  return beginSession("verify-email", { email, code, remember_me: rememberMe })
}

export function resetPassword(email: string, code: string, newPassword: string) {
  return apiRequest<{ password_reset: boolean }>("/auth/reset-password", {
    method: "POST", body: JSON.stringify({ email, code, new_password: newPassword }),
  })
}
