import type { ApiEnvelope } from "../types"

export type { ApiEnvelope } from "../types"

export class ApiRequestError extends Error {
  readonly status: number
  readonly errors: ApiEnvelope<unknown>["errors"]

  constructor(message: string, status: number, errors: ApiEnvelope<unknown>["errors"] = null) {
    super(message)
    this.name = "ApiRequestError"
    this.status = status
    this.errors = errors
  }

  get code() {
    if (this.status === 401) return "UNAUTHORIZED"
    if (this.status === 403) return "FORBIDDEN"
    if (this.status === 0) return "NETWORK_ERROR"
    return "HTTP_ERROR"
  }
}

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8888").replace(
  /\/$/,
  "",
)

export function apiUrl(path: string) {
  if (!/^https?:\/\/[^/?#@]+$/i.test(apiBaseUrl)) {
    throw new ApiRequestError("NEXT_PUBLIC_API_URL phải là địa chỉ FastAPI không kèm đường dẫn.", 0)
  }
  return `${apiBaseUrl}/api/v1${path}`
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  accessToken?: string | null,
): Promise<T> {
  // Only send account credentials to the configured FastAPI origin.
  if (!/^https?:\/\/[^/?#@]+$/i.test(apiBaseUrl)) {
    throw new ApiRequestError("NEXT_PUBLIC_API_URL phải là địa chỉ FastAPI không kèm đường dẫn.", 0)
  }
  const headers = new Headers(init.headers)
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`)
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  let response: Response
  try {
    response = await fetch(apiUrl(path), {
      ...init,
      headers,
      cache: "no-store",
      redirect: "error",
    })
  } catch {
    throw new ApiRequestError(
      "Không thể kết nối máy chủ. Hãy kiểm tra FastAPI đang chạy.",
      0,
    )
  }

  if (response.status === 204) {
    return undefined as T
  }

  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null
  if (init.method === "DELETE" && response.ok && payload?.success === true && payload.data === null) {
    return undefined as T
  }
  if (!response.ok || payload?.success !== true || payload.data == null) {
    throw new ApiRequestError(
      payload?.message || "Yêu cầu không thể hoàn thành.",
      response.ok ? 502 : response.status,
      payload?.errors ?? null,
    )
  }
  return payload.data
}
