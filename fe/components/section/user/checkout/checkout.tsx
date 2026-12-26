"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingBag } from "lucide-react";
import { getAccessToken } from "@/lib/auth-session";
import { ApiRequestError } from "@/lib/api/client";
import { createCheckoutOrder } from "@/lib/api/orders";
import { readStockConflicts, type StockConflict } from "@/lib/checkout-stock";
import { formatPrice } from "@/lib/storefront/catalog";
import { useShop } from "@/lib/storefront/store";
import { useCart } from "@/components/section/user/cart/cart-provider";
import { AddressDetails, CheckoutFrame, CheckoutGate, CheckoutLoading, CheckoutMessage } from "./checkout-ui";
import styles from "./checkout.module.css";

export function Checkout() {
  const shop = useShop();
  const cart = useCart();

  return (
    <CheckoutFrame step={0} title="Xác nhận đơn hàng" description="Kiểm tra địa chỉ và số lượng trước khi giữ hàng.">
      <CheckoutGate ready={shop.ready && (cart.status !== "loading" || cart.cart.id !== null)}
        signedIn={cart.status !== "unauthenticated"}>
        {shop.state.accountStatus === "loading" ? <CheckoutLoading /> :
          shop.state.accountError ? (
            <div role="alert" className={`${styles.card} space-y-3 p-6`}>
              <p>{shop.state.accountError}</p>
              <button onClick={() => void shop.refreshAccount()} className={styles.primary}>Thử lại</button>
            </div>
          ) : <CheckoutForm key={shop.state.userId} />}
      </CheckoutGate>
    </CheckoutFrame>
  );
}

function CheckoutForm() {
  const { state } = useShop();
  const { cart, status, error, mutationItemId, refresh, updateQuantity, removeItem } = useCart();
  const router = useRouter();
  const [addressChoice, setAddressChoice] = useState("");
  const [conflicts, setConflicts] = useState<StockConflict[]>([]);
  const [orderError, setOrderError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState(false);
  const busy = useRef(false);
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const address = state.addresses.find((item) => item.id === addressChoice) ??
    state.addresses.find((item) => item.isDefault) ?? state.addresses[0];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || editing || mutationItemId !== null || !address || !cart.items.length) return;
    const token = getAccessToken();
    if (!token) {
      router.push("/sign-in?next=/checkout");
      return;
    }
    const fingerprint = JSON.stringify([token, address.id, cart.items.map((item) => [item.variant_id, item.quantity])]);
    if (attempt.current?.fingerprint !== fingerprint) {
      attempt.current = { fingerprint, key: crypto.randomUUID() };
    }
    busy.current = true;
    setSubmitting(true);
    setOrderError("");
    setConflicts([]);
    try {
      const order = await createCheckoutOrder(token, attempt.current.key, Number(address.id));
      if (getAccessToken() !== token) return;
      router.push(`/account/orders/${encodeURIComponent(order.order_code)}`);
    } catch (requestError) {
      if (getAccessToken() !== token) return;
      if (requestError instanceof ApiRequestError && requestError.status === 401) {
        router.push("/sign-in?next=/checkout");
        return;
      }
      const shortages = requestError instanceof ApiRequestError && requestError.status === 409
        ? readStockConflicts(requestError.errors) : [];
      setConflicts(shortages);
      setOrderError(shortages.length
        ? "Một số sản phẩm không còn đủ hàng. Hãy sửa các dòng bên dưới rồi thử lại."
        : requestError instanceof Error ? requestError.message : "Chưa tạo được đơn. Hãy thử lại.");
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  async function editItem(itemId: number, quantity: number | null) {
    if (busy.current) return;
    busy.current = true;
    setEditing(true);
    setOrderError("");
    try {
      if (quantity === null) await removeItem(itemId);
      else await updateQuantity(itemId, quantity);
      const item = cart.items.find((line) => line.id === itemId);
      setConflicts((current) => current.filter((conflict) => conflict.variantId !== item?.variant_id));
    } catch (requestError) {
      setOrderError(requestError instanceof Error ? requestError.message : "Chưa cập nhật được giỏ hàng.");
    } finally {
      busy.current = false;
      setEditing(false);
    }
  }

  if (status === "error" && !cart.items.length) {
    return <div role="alert" className={`${styles.card} space-y-3 p-6`}>
      <p>{error}</p><button onClick={() => void refresh()} className={styles.primary}>Tải lại giỏ hàng</button>
    </div>;
  }
  if (!cart.items.length) {
    return <CheckoutMessage icon={<ShoppingBag aria-hidden="true" />} title="Giỏ hàng trống" description="Thêm sản phẩm trước khi đặt hàng.">
      <Link href="/products" className={styles.primary}>Xem sản phẩm</Link>
    </CheckoutMessage>;
  }

  const disabled = submitting || editing || mutationItemId !== null;
  return (
    <form onSubmit={submit} className="grid items-start gap-5 lg:grid-cols-[1fr_24rem]">
      <section className={`${styles.card} space-y-4 p-5`} aria-label="Sản phẩm trong đơn">
        <h2 className="text-xl font-semibold">Sản phẩm</h2>
        {orderError && <p role="alert" className={styles.error}>{orderError}</p>}
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {cart.items.map((item) => {
          const conflict = conflicts.find((entry) => entry.variantId === item.variant_id &&
            (entry.requested === null || entry.requested === item.quantity));
          return <article key={item.id} className="space-y-2 border-b border-zinc-100 py-4">
            <h3 className="font-semibold">{item.product_name}</h3>
            <p>{[item.sku, item.size, item.color].filter(Boolean).join(" · ")}</p>
            <p>{item.quantity} × {formatPrice(item.unit_price_minor)} = {formatPrice(item.line_subtotal_minor)}</p>
            {conflict && <div role="alert" className={`${styles.error} space-y-2`}>
              <p>{conflict.available === null ? "Phiên bản này đã ngừng bán hoặc không còn tồn tại."
                : `Bạn chọn ${conflict.requested}, hiện còn ${conflict.available} sản phẩm có thể mua.`}</p>
              {conflict.available !== null && conflict.available > 0 &&
                <button type="button" disabled={disabled} className={styles.secondary}
                  onClick={() => void editItem(item.id, conflict.available)}>
                  Giảm còn {conflict.available}
                </button>}
            </div>}
            <button type="button" disabled={disabled} onClick={() => void editItem(item.id, null)} className={styles.link}>
              Xóa sản phẩm
            </button>
          </article>;
        })}
        <Link href="/cart" className={styles.link}>Sửa số lượng trong giỏ</Link>
      </section>
      <aside className={`${styles.card} space-y-4 p-5`}>
        <h2 className="text-xl font-semibold">Địa chỉ nhận hàng</h2>
        {address ? <>
          <label className="block">Chọn địa chỉ
            <select value={address.id} onChange={(event) => setAddressChoice(event.target.value)}
              disabled={disabled} className={styles.field}>
              {state.addresses.map((item) => <option key={item.id} value={item.id}>{item.label} — {item.line1}</option>)}
            </select>
          </label>
          <AddressDetails address={address} />
        </> : <p>Thêm địa chỉ nhận hàng để tiếp tục.</p>}
        <Link href="/account/addresses" className={styles.link}>Thêm hoặc sửa địa chỉ</Link>
        <p className="flex justify-between gap-3 font-semibold"><span>Tạm tính sản phẩm</span><span>{formatPrice(cart.subtotal_minor)}</span></p>
        <p className={`${styles.muted} text-sm`}>Số tiền và thời hạn giữ hàng được hiển thị trên đơn sau khi xác nhận.</p>
        <button type="submit" disabled={disabled || !address} className={`${styles.primary} w-full`}>
          {submitting ? "Đang kiểm tra tồn kho…" : "Xác nhận và giữ hàng"}
        </button>
      </aside>
    </form>
  );
}
