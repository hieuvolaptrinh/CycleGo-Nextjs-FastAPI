import type { ApiEnvelope } from "../types"

export type { ApiEnvelope } from "../types"

export class ApiRequestError extends Error {
  readonly status: number
  readonly errors: ApiEnvelope<unknown>["errors"]
  private readonly apiCode?: string

  constructor(message: string, status: number, errors: ApiEnvelope<unknown>["errors"] = null, apiCode?: string) {
    super(message)
    this.name = "ApiRequestError"
    this.status = status
    this.errors = errors
    this.apiCode = apiCode
  }

  get code() {
    if (this.apiCode) return this.apiCode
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
  if (!accessToken || typeof window === "undefined") return request<T>(apiUrl(path), init, accessToken)
  const { clearAccessToken, ensureAccessToken, getSessionId, SessionRefreshError, tokenSessionId } = await import("../auth-session")
  const sid = tokenSessionId(accessToken)
  if (!sid) return request<T>(apiUrl(path), init, accessToken)
  const refreshToken = async (rejected?: string) => {
    if (sid !== getSessionId()) throw new ApiRequestError("Phiên đăng nhập đã thay đổi.", 401)
    const token = await ensureAccessToken(rejected).catch((error: unknown) => {
      if (error instanceof SessionRefreshError) throw new ApiRequestError(error.message, error.status)
      throw error
    })
    if (!token || sid !== getSessionId()) throw new ApiRequestError("Phiên đăng nhập đã hết hạn.", 401)
    return token
  }
  const bearer = await refreshToken()
  try {
    return await request<T>(apiUrl(path), init, bearer)
  } catch (error) {
    if (!(error instanceof ApiRequestError) || sid !== getSessionId()) throw error
    if (error.code === "SESSION_INVALID") clearAccessToken()
    if (error.code !== "ACCESS_EXPIRED") throw error
    // FastAPI rejects ACCESS_EXPIRED in the authentication dependency before the handler runs.
    return request<T>(apiUrl(path), init, await refreshToken(bearer))
  }
}

export function authRequest<T>(action: string, init: RequestInit = {}) {
  return request<T>(`/api/session/${action}`, { ...init, method: "POST" })
}

async function request<T>(url: string, init: RequestInit, accessToken?: string | null): Promise<T> {
  const headers = new Headers(init.headers)
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`)
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  let response: Response
  try {
    response = await fetch(url, {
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
      payload?.code,
    )
  }
  return payload.data
}
