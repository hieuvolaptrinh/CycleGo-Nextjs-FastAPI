import type { NextRequest } from "next/server"
import { apiUrl } from "@/lib/api/client"

const browserPath = "/api/session"
const cookieName = "cyclego_refresh"
const routes = new Set([
  "sign-in", "verify-email", "oauth/google/exchange", "oauth/facebook/exchange", "refresh", "end-session",
])

function fail(status: number, message: string) {
  return Response.json({ success: false, message, data: null, errors: null }, {
    status, headers: { "Cache-Control": "no-store" },
  })
}

export async function POST(request: NextRequest, context: { params: Promise<{ operation: string[] }> }) {
  const { operation } = await context.params
  const route = operation.join("/")
  if (!routes.has(route)) return fail(404, "Không tìm thấy thao tác phiên đăng nhập.")

  const origin = process.env.AUTH_APP_ORIGIN || request.nextUrl.origin
  if (request.headers.get("Origin") !== origin) return fail(403, "Nguồn yêu cầu không hợp lệ.")

  const secure = origin.startsWith("https://")
  const isCookieAction = route === "refresh" || route === "end-session"
  const headers = new Headers({ "Content-Type": "application/json" })
  if (isCookieAction) {
    const token = request.cookies.get(cookieName)?.value
    const expectedSid = request.headers.get("X-Session-Id")
    if (route === "end-session" && expectedSid && token && token.split(".")[0] !== expectedSid) {
      return Response.json({ success: true, message: "Success", data: { signed_out: true }, errors: null }, {
        headers: { "Cache-Control": "no-store" },
      })
    }
    if (token && /^[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token)) headers.set("Cookie", `${cookieName}=${token}`)
  }
  if (route === "refresh") headers.set("X-Refresh-Attempt", request.headers.get("X-Refresh-Attempt") ?? "")
  if (route === "end-session") headers.set("X-Session-Action", "logout")

  try {
    const upstream = await fetch(apiUrl(`/auth/${route}`), {
      method: "POST", headers, body: isCookieAction ? undefined : await request.text(),
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
    })
    const outgoing = new Headers({ "Cache-Control": "no-store", "Content-Type": "application/json" })
    const cookie = upstream.headers.getSetCookie().find((value) => value.startsWith(`${cookieName}=`))
    if (cookie && upstream.ok) {
      const scoped = cookie.replace(/;\s*Path=\/api(?=;|$)/i, `; Path=${browserPath}`)
      outgoing.set("Set-Cookie", secure && !/;\s*Secure(?=;|$)/i.test(scoped) ? `${scoped}; Secure` : scoped)
    } else if (route === "end-session") {
      outgoing.set("Set-Cookie", expiredCookie(secure))
    }
    return new Response(upstream.body, { status: upstream.status, headers: outgoing })
  } catch {
    const response = fail(502, "Không thể kết nối dịch vụ đăng nhập.")
    if (route === "end-session") response.headers.set("Set-Cookie", expiredCookie(secure))
    return response
  }
}

function expiredCookie(secure: boolean) {
  return `${cookieName}=; Path=${browserPath}; Max-Age=0; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`
}
