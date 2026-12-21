import { apiRequest, apiUrl } from "./client"

import type { AuthResponse, AuthUser } from "../types"

export type { AuthUser } from "../types"

export function getCurrentUser(accessToken: string) {
  return apiRequest<AuthUser>("/auth/me", { signal: AbortSignal.timeout(10_000) }, accessToken)
}

export function signOutWithApi(accessToken: string) {
  return apiRequest<{ signed_out: boolean }>(
    "/auth/sign-out",
    { method: "POST", signal: AbortSignal.timeout(10_000), keepalive: true },
    accessToken,
  )
}

export function signInWithApi(email: string, password: string) {
  return apiRequest<AuthResponse>("/auth/sign-in", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  })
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
  return apiRequest<AuthResponse>("/auth/sign-up", { method: "POST", body })
}

export type OAuthProvider = "google" | "facebook"

export function oauthLoginUrl(provider: OAuthProvider) {
  return apiUrl(`/auth/oauth/${provider}/login`)
}

export function exchangeOAuthCode(provider: OAuthProvider, code: string) {
  return apiRequest<AuthResponse>(`/auth/oauth/${provider}/exchange`, {
    method: "POST",
    body: JSON.stringify({ code }),
    signal: AbortSignal.timeout(15_000),
  })
}
