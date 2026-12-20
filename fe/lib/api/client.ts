export type ApiEnvelope<T> = {
  success: boolean
  message: string
  data: T | null
  errors: Array<{ field: string | null; message: string }> | null
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = "ApiRequestError"
  }
}

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8888").replace(
  /\/$/,
  "",
)

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  accessToken?: string | null,
): Promise<T> {
  const headers = new Headers(init.headers)
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`)
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  let response: Response
  try {
    response = await fetch(`${apiBaseUrl}/api/v1${path}`, {
      ...init,
      headers,
      cache: "no-store",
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
  if (!response.ok || !payload?.success || payload.data === null) {
    throw new ApiRequestError(
      payload?.message || "Yêu cầu không thể hoàn thành.",
      response.status,
    )
  }
  return payload.data
}
