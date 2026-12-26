import type { ApiEnvelope, AuthResponse } from "./types"

const LEGACY_KEY = "cyclego.access-token"
const CHANNEL_KEY = "cyclego.session-change"
const CHANGED_EVENT = "cyclego-auth-changed"
const SESSION_LOCK = "cyclego-session-cookie"

let session: AuthResponse | null = null
let generation = 0
let mayRestore = true
let pending: { generation: number; result: Promise<string | null> } | undefined
let attemptId: string | undefined
let listening = false

export class SessionRefreshError extends Error {
  readonly status: number

  constructor(status: number) {
    super("Không thể làm mới phiên đăng nhập. Vui lòng thử lại.")
    this.status = status
  }
}

function notify() {
  window.dispatchEvent(new Event(CHANGED_EVENT))
}

function announce(action: "sign-in" | "sign-out", sid: string) {
  try {
    window.localStorage.setItem(CHANNEL_KEY, `${action}:${sid}:${crypto.randomUUID()}`)
  } catch {
    // Storage availability must not affect the local session.
  }
}

function initialize() {
  if (listening || typeof window === "undefined") return
  listening = true
  try { window.localStorage.removeItem(LEGACY_KEY) } catch { /* Storage may be disabled. */ }
  window.addEventListener("storage", (event) => {
    if (event.key !== CHANNEL_KEY || !event.newValue) return
    const [action, sid] = event.newValue.split(":")
    if (action === "sign-out" && session && sid !== session.session_id) return
    if (action === "sign-in" || action === "sign-out") invalidate(action === "sign-in")
  })
  let lastActivity = 0
  const recordActivity = (event: Event) => {
    if (!event.isTrusted || !session || Date.now() - lastActivity < 60_000) return
    lastActivity = Date.now()
    const revision = generation
    void ensureAccessToken().then(async (token) => {
      if (!token || revision !== generation) return
      const { apiRequest } = await import("./api/client")
      await apiRequest("/auth/activity", { method: "POST", signal: AbortSignal.timeout(10_000) }, token)
    }).catch(() => { lastActivity = 0 })
  }
  window.addEventListener("pointerdown", recordActivity, { passive: true })
  window.addEventListener("keydown", recordActivity)
  window.addEventListener("wheel", recordActivity, { passive: true })
  window.addEventListener("touchstart", recordActivity, { passive: true })
}

function invalidate(restore: boolean) {
  generation += 1
  session = null
  attemptId = undefined
  mayRestore = restore
  notify()
}

export function getAccessToken() {
  return session?.access_token ?? null
}

export function getSessionId() {
  return session?.session_id ?? null
}

export function tokenSessionId(token: string | null | undefined) {
  if (!token) return null
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")))
    return typeof payload.sid === "string" ? payload.sid : null
  } catch {
    return null
  }
}

export function isCurrentSession(token: string | null) {
  const sid = tokenSessionId(token)
  return token === getAccessToken() || (sid !== null && sid === getSessionId())
}

export function saveAccessToken(result: AuthResponse) {
  initialize()
  if (getSessionId() === result.session_id) return
  generation += 1
  session = result
  attemptId = undefined
  mayRestore = true
  announce("sign-in", result.session_id)
  notify()
}

export function clearAccessToken(broadcast = true) {
  const wasActive = mayRestore || session !== null
  if (!wasActive) return
  const sid = getSessionId()
  invalidate(false)
  if (broadcast && sid) announce("sign-out", sid)
}

export function subscribeToAuthChanges(listener: () => void) {
  if (typeof window === "undefined") return () => undefined
  initialize()
  window.addEventListener(CHANGED_EVENT, listener)
  return () => window.removeEventListener(CHANGED_EVENT, listener)
}

export async function withSessionLock<T>(work: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks) return navigator.locks.request(SESSION_LOCK, work)
  return work()
}

export function ensureAccessToken(rejected?: string): Promise<string | null> {
  if (typeof window === "undefined") return Promise.resolve(null)
  initialize()
  if (!mayRestore) return Promise.resolve(null)
  const token = getAccessToken()
  if (session && token !== rejected && Date.parse(`${session.expiration}Z`) - Date.now() > 15_000) {
    return Promise.resolve(token)
  }
  if (pending?.generation !== generation) {
    const revision = generation
    const expectedSession = getSessionId()
    const result = withSessionLock(() => refresh(revision, expectedSession)).finally(() => {
      if (pending?.result === result) pending = undefined
    })
    pending = { generation: revision, result }
  }
  return pending.result
}

async function refresh(revision: number, expectedSession: string | null) {
  if (revision !== generation) return null
  const attempt = attemptId ??= crypto.randomUUID()
  let response: Response | undefined
  for (let retry = 0; retry < 2 && revision === generation; retry += 1) {
    response = await fetch("/api/session/refresh", {
      method: "POST", headers: { "X-Refresh-Attempt": attempt },
      cache: "no-store", signal: AbortSignal.timeout(12_000),
    }).catch(() => undefined)
    if (response && response.status !== 409 && response.status < 500) break
    if (retry === 0) await new Promise((resolve) => setTimeout(resolve, 300))
  }
  if (revision !== generation) return null
  if (response?.status === 401) {
    clearAccessToken(false)
    return null
  }
  if (!response?.ok) throw new SessionRefreshError(response?.status ?? 0)
  const payload = await response.json() as ApiEnvelope<AuthResponse>
  if (revision !== generation) return null
  if (!payload.data?.session_id || !payload.data.access_token) throw new SessionRefreshError(502)
  if (expectedSession && expectedSession !== payload.data.session_id) {
    invalidate(true)
    return null
  }
  session = payload.data
  attemptId = undefined
  if (!expectedSession) notify()
  return session.access_token
}
