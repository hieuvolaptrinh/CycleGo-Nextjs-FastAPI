import assert from "node:assert/strict"
import test from "node:test"
import {
  clearAccessToken, ensureAccessToken, getAccessToken, isCurrentSession, saveAccessToken, subscribeToAuthChanges,
} from "./auth-session.ts"

function authResult(sid, tokenVersion, expiresIn) {
  const payload = Buffer.from(JSON.stringify({ sid })).toString("base64url")
  return {
    access_token: `jwt.${payload}.${tokenVersion}`,
    expiration: new Date(Date.now() + expiresIn).toISOString().slice(0, -1),
    session_id: sid,
    user_info: { id: 1, role: "customer" },
  }
}

test("refresh shares one request, preserves session identity and ignores results after logout", async (t) => {
  const window = new EventTarget()
  const stored = new Map([["cyclego.access-token", "legacy"]])
  window.localStorage = { removeItem: (key) => stored.delete(key), setItem: (key, value) => stored.set(key, value) }
  globalThis.window = window

  let resolveRefresh
  const fetchMock = t.mock.method(globalThis, "fetch", () => new Promise((resolve) => { resolveRefresh = resolve }))
  let notifications = 0
  const unsubscribe = subscribeToAuthChanges(() => { notifications += 1 })
  t.after(() => { unsubscribe(); delete globalThis.window })

  const expired = authResult("one", "old", -1000)
  const refreshed = authResult("one", "new", 600_000)
  saveAccessToken(expired)
  assert.equal(stored.has("cyclego.access-token"), false)
  const requests = [ensureAccessToken(), ensureAccessToken()]
  assert.equal(fetchMock.mock.callCount(), 1)
  resolveRefresh(Response.json({ data: refreshed }))
  assert.deepEqual(await Promise.all(requests), [refreshed.access_token, refreshed.access_token])
  assert.equal(isCurrentSession(expired.access_token), true)
  assert.equal(notifications, 1)

  const late = ensureAccessToken(refreshed.access_token)
  clearAccessToken()
  resolveRefresh(Response.json({ data: authResult("one", "late", 600_000) }))
  assert.equal(await late, null)
  assert.equal(getAccessToken(), null)
  assert.equal(isCurrentSession(expired.access_token), false)
  assert.equal(notifications, 2)
})
