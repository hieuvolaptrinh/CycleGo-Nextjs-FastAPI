const ACCESS_TOKEN_KEY = "cyclego.access-token"
const AUTH_CHANGED_EVENT = "cyclego-auth-changed"

function notifyAuthChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_CHANGED_EVENT))
  }
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null
  return window.localStorage.getItem(ACCESS_TOKEN_KEY)
}

export function saveAccessToken(token: string) {
  window.localStorage.setItem(ACCESS_TOKEN_KEY, token)
  notifyAuthChanged()
}

export function clearAccessToken() {
  if (typeof window === "undefined" || !getAccessToken()) return
  window.localStorage.removeItem(ACCESS_TOKEN_KEY)
  notifyAuthChanged()
}

export function subscribeToAuthChanges(listener: () => void) {
  if (typeof window === "undefined") return () => undefined
  const onStorage = (event: StorageEvent) => {
    if (event.key === ACCESS_TOKEN_KEY || event.key === null) listener()
  }
  window.addEventListener(AUTH_CHANGED_EVENT, listener)
  window.addEventListener("storage", onStorage)
  return () => {
    window.removeEventListener(AUTH_CHANGED_EVENT, listener)
    window.removeEventListener("storage", onStorage)
  }
}
