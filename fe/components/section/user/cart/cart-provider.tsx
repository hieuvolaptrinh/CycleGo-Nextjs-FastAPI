"use client"

import * as React from "react"

import { getAccessToken, isCurrentSession, subscribeToAuthChanges } from "@/lib/auth-session"
import { clearSession } from "@/lib/storefront/store"
import { ApiRequestError } from "@/lib/api/client"
import {
  getCart,
  removeCartItem,
  type Cart,
  updateCartItem,
} from "@/lib/api/cart"

type CartStatus = "loading" | "ready" | "unauthenticated" | "error"

type CartContextValue = {
  cart: Cart
  status: CartStatus
  error: string | null
  mutationItemId: number | null
  refresh: () => Promise<void>
  updateQuantity: (itemId: number, quantity: number) => Promise<void>
  removeItem: (itemId: number) => Promise<void>
}

const emptyCart: Cart = { id: null, items: [], subtotal_minor: 0 }
const CartContext = React.createContext<CartContextValue | null>(null)

function messageFrom(error: unknown) {
  return error instanceof Error ? error.message : "Không thể cập nhật giỏ hàng."
}

function isExpiredSession(error: unknown) {
  return (
    error instanceof ApiRequestError &&
    (error.status === 401 || error.code === "SESSION_INVALID")
  )
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = React.useState<Cart>(emptyCart)
  const [status, setStatus] = React.useState<CartStatus>("loading")
  const [error, setError] = React.useState<string | null>(null)
  const [mutationItemId, setMutationItemId] = React.useState<number | null>(null)

  const refresh = React.useCallback(async () => {
    const token = getAccessToken()
    if (!token) {
      setCart(emptyCart)
      setError(null)
      setStatus("unauthenticated")
      return
    }

    setStatus("loading")
    setError(null)
    try {
      const next = await getCart(token)
      if (!isCurrentSession(token)) return
      setCart(next)
      setStatus("ready")
    } catch (requestError) {
      if (!isCurrentSession(token)) return
      if (isExpiredSession(requestError)) {
        clearSession()
        setCart(emptyCart)
        setStatus("unauthenticated")
        return
      }
      setStatus("error")
      setError(messageFrom(requestError))
    }
  }, [])

  React.useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0)
    const unsubscribe = subscribeToAuthChanges(() => {
      setCart(emptyCart)
      setMutationItemId(null)
      void refresh()
    })
    return () => {
      window.clearTimeout(timer)
      unsubscribe()
    }
  }, [refresh])

  React.useEffect(() => {
    const onReturn = () => {
      if (!document.hidden && mutationItemId === null) void refresh()
    }
    window.addEventListener("focus", onReturn)
    document.addEventListener("visibilitychange", onReturn)
    return () => {
      window.removeEventListener("focus", onReturn)
      document.removeEventListener("visibilitychange", onReturn)
    }
  }, [refresh, mutationItemId])

  const updateQuantity = React.useCallback(
    async (itemId: number, quantity: number) => {
      const token = getAccessToken()
      if (!token) {
        setStatus("unauthenticated")
        return
      }
      setMutationItemId(itemId)
      setError(null)
      try {
        const next = await updateCartItem(token, itemId, quantity)
        if (!isCurrentSession(token)) return
        setCart(next)
        setStatus("ready")
      } catch (requestError) {
        if (!isCurrentSession(token)) return
        if (isExpiredSession(requestError)) {
          clearSession()
          setCart(emptyCart)
          setStatus("unauthenticated")
        } else {
          setError(messageFrom(requestError))
        }
        throw requestError
      } finally {
        if (isCurrentSession(token)) setMutationItemId(null)
      }
    },
    [],
  )

  const removeItem = React.useCallback(
    async (itemId: number) => {
      const token = getAccessToken()
      if (!token) {
        setStatus("unauthenticated")
        return
      }
      setMutationItemId(itemId)
      setError(null)
      try {
        await removeCartItem(token, itemId)
        if (!isCurrentSession(token)) return
        const next = await getCart(token)
        if (!isCurrentSession(token)) return
        setCart(next)
        setStatus("ready")
      } catch (requestError) {
        if (!isCurrentSession(token)) return
        if (isExpiredSession(requestError)) {
          clearSession()
          setCart(emptyCart)
          setStatus("unauthenticated")
        } else {
          setError(messageFrom(requestError))
        }
        throw requestError
      } finally {
        if (isCurrentSession(token)) setMutationItemId(null)
      }
    },
    [],
  )

  const value = React.useMemo(
    () => ({
      cart,
      status,
      error,
      mutationItemId,
      refresh,
      updateQuantity,
      removeItem,
    }),
    [cart, error, mutationItemId, refresh, removeItem, status, updateQuantity],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = React.useContext(CartContext)
  if (!context) {
    throw new Error("useCart must be used inside CartProvider")
  }
  return context
}
