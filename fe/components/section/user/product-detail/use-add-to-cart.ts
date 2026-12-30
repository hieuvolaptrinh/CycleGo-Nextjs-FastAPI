"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { getAccessToken, isCurrentSession } from "@/lib/auth-session";
import { addCartItem } from "@/lib/api/cart";
import { ApiRequestError } from "@/lib/api/client";
import { clearSession } from "@/lib/storefront/store";
import { useCart } from "@/components/section/user/cart/cart-provider";

export function useAddToCart() {
  const router = useRouter();
  const { refresh } = useCart();
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  function signIn() {
    router.push(`/sign-in?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }

  /** Resolves to true when the item is in the cart. Sends guests to sign in. */
  async function add(variantId: number, quantity: number) {
    if (submitting.current) return false;
    const token = getAccessToken();
    if (!token) {
      signIn();
      return false;
    }
    submitting.current = true;
    setPending(true);
    setError("");
    try {
      await addCartItem(token, variantId, quantity);
      if (!isCurrentSession(token)) return false;
      await refresh();
      toast.success("Đã thêm sản phẩm vào giỏ hàng.");
      return true;
    } catch (cause) {
      if (!isCurrentSession(token)) return false;
      if (cause instanceof ApiRequestError && cause.status === 401) {
        clearSession();
        signIn();
        return false;
      }
      setError(cause instanceof Error ? cause.message : "Chưa thêm được sản phẩm. Hãy thử lại.");
      return false;
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return { add, pending, error, clearError: () => setError("") };
}
