"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getAccessToken, isCurrentSession } from "@/lib/auth-session";
import { addCartItem } from "@/lib/api/cart";
import { ApiRequestError } from "@/lib/api/client";
import { clearSession } from "@/lib/storefront/store";
import { Button } from "@/components/ui/button";
import { useCart } from "@/components/section/user/cart/cart-provider";

export function AddToCart({ variantId, availableQuantity }: {
  variantId: number;
  availableQuantity: number;
}) {
  const router = useRouter();
  const { refresh } = useCart();
  const submitting = useRef(false);
  const [quantity, setQuantity] = useState(1);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const outOfStock = availableQuantity <= 0;

  async function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || outOfStock) return;
    const token = getAccessToken();
    if (!token) {
      router.push(`/sign-in?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    submitting.current = true;
    setPending(true);
    setMessage("");
    try {
      await addCartItem(token, variantId, quantity);
      if (!isCurrentSession(token)) return;
      await refresh();
      setMessage("Đã thêm sản phẩm vào giỏ hàng.");
    } catch (error) {
      if (!isCurrentSession(token)) return;
      if (error instanceof ApiRequestError && error.status === 401) {
        clearSession();
        router.push(`/sign-in?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
        return;
      }
      setMessage(error instanceof Error ? error.message : "Chưa thêm được sản phẩm. Hãy thử lại.");
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <form onSubmit={addItem} className="space-y-3">
      <label className="flex items-center gap-3">
        Số lượng
        <input type="number" min={1} max={Math.max(1, availableQuantity)} step={1}
          value={quantity} onChange={(event) => setQuantity(Number(event.target.value))}
          required disabled={outOfStock || pending} className="w-24 rounded-md border p-2" />
      </label>
      <p className="text-sm text-fg-muted">Còn {availableQuantity} sản phẩm</p>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" className="min-h-11" disabled={outOfStock || pending}>
          {pending ? "Đang thêm…" : outOfStock ? "Hết hàng" : "Thêm vào giỏ"}
        </Button>
        <Link href="/cart" className="inline-flex min-h-11 items-center underline">Xem giỏ hàng</Link>
      </div>
      <p role="status" aria-live="polite">{message}</p>
    </form>
  );
}
