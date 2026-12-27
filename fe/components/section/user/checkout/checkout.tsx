"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { getAccessToken, isCurrentSession } from "@/lib/auth-session";
import { ApiRequestError } from "@/lib/api/client";
import { createCheckoutOrder, getCheckoutQuote, type DeliveryMethod, type CheckoutQuote } from "@/lib/api/orders";
import { persistAddress } from "@/lib/api/profile";
import { readStockConflicts, type StockConflict } from "@/lib/checkout-stock";
import { formatVnd as formatPrice } from "@/lib/format";
import { paymentPath } from "@/lib/payment";
import { clearSession, useShop, type Address } from "@/lib/storefront/store";
import { AddressEditor } from "@/components/section/user/account/addresses";
import { useCart } from "@/components/section/user/cart/cart-provider";
import { AddressDetails, CheckoutFrame, CheckoutGate, CheckoutLoading, CheckoutMessage, primary, primaryLink, textLink } from "./checkout-ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function Checkout() {
  const shop = useShop();
  const cart = useCart();

  return (
    <CheckoutFrame step={0} title="Xác nhận đơn hàng" description="Kiểm tra địa chỉ và số lượng trước khi giữ hàng.">
      <CheckoutGate ready={shop.ready && (cart.status !== "loading" || cart.cart.id !== null)}
        signedIn={cart.status !== "unauthenticated"}>
        {shop.state.accountStatus === "loading" ? <CheckoutLoading /> :
          shop.state.accountError ? (
            <Alert className="border-danger-600/20 bg-danger-50"><AlertDescription className="space-y-3">
              <p>{shop.state.accountError}</p>
              <Button onClick={() => void shop.refreshAccount()} className={primary}>Thử lại</Button>
            </AlertDescription></Alert>
          ) : <CheckoutForm key={shop.state.userId} />}
      </CheckoutGate>
    </CheckoutFrame>
  );
}

function CheckoutForm() {
  const { state, refreshAccount } = useShop();
  const { cart, status, error, mutationItemId, refresh, updateQuantity, removeItem } = useCart();
  const router = useRouter();
  const [addressChoice, setAddressChoice] = useState("");
  const [conflicts, setConflicts] = useState<StockConflict[]>([]);
  const [orderError, setOrderError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [addingAddress, setAddingAddress] = useState(false);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("standard");
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [quoteState, setQuoteState] = useState<{
    context: string; quote: CheckoutQuote | null; error: string;
  } | null>(null);
  const busy = useRef(false);
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const address = state.addresses.find((item) => item.id === addressChoice) ??
    state.addresses.find((item) => item.isDefault) ?? state.addresses[0];
  const addressId = address ? Number(address.id) : null;
  const hasItems = cart.items.length > 0;
  const quoteContext = JSON.stringify([state.userId, address, deliveryMethod, quoteAttempt,
    cart.items.map((item) => [item.variant_id, item.quantity, item.unit_price_minor])]);
  const quote = quoteState?.context === quoteContext ? quoteState.quote : null;
  const quoteError = quoteState?.context === quoteContext ? quoteState.error : "";

  useEffect(() => {
    const token = getAccessToken();
    if (!token || addressId === null || !hasItems) return;
    const controller = new AbortController();
    const pendingQuote = getCheckoutQuote(token, addressId, deliveryMethod, controller.signal);
    async function load() {
      try {
        const result = await pendingQuote;
        if (controller.signal.aborted || !isCurrentSession(token)) return;
        setQuoteState({ context: quoteContext, quote: result, error: "" });
      } catch (error) {
        if (controller.signal.aborted || !isCurrentSession(token)) return;
        if (error instanceof ApiRequestError && error.status === 401) {
          clearSession();
          return;
        }
        let message = error instanceof Error ? error.message : "Chưa tính được tổng tiền.";
        if (message === "shipping_address_incomplete") {
          message = "Bổ sung tỉnh/thành và thông tin nhận hàng trong địa chỉ.";
        }
        setQuoteState({ context: quoteContext, quote: null, error: message });
        if (error instanceof ApiRequestError && error.status === 409) {
          setConflicts(readStockConflicts(error.errors));
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [addressId, deliveryMethod, quoteContext, hasItems]);

  useEffect(() => {
    const onReturn = () => {
      if (!document.hidden) setQuoteAttempt((current) => current + 1);
    };
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, []);

  async function saveAddress(newAddress: Address) {
    const token = getAccessToken();
    if (!token) throw new Error("Đăng nhập lại để lưu địa chỉ.");
    const saved = await persistAddress(newAddress, token);
    if (!isCurrentSession(token)) return;
    await refreshAccount(true);
    setAddressChoice(saved.id);
    setAddingAddress(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || editing || addingAddress || mutationItemId !== null || !address || !quote || !cart.items.length) return;
    const token = getAccessToken();
    if (!token) {
      router.push("/sign-in?next=/checkout");
      return;
    }
    const fingerprint = JSON.stringify([token, address.id, deliveryMethod, cart.items.map((item) => [item.variant_id, item.quantity])]);
    if (attempt.current?.fingerprint !== fingerprint) {
      attempt.current = { fingerprint, key: crypto.randomUUID() };
    }
    busy.current = true;
    setSubmitting(true);
    setOrderError("");
    setConflicts([]);
    try {
      const order = await createCheckoutOrder(token, attempt.current.key, Number(address.id),
        deliveryMethod, quote.shipping_fee_minor, quote.total_minor);
      if (!isCurrentSession(token)) return;
      router.replace(paymentPath(order.order_code));
    } catch (requestError) {
      if (!isCurrentSession(token)) return;
      if (requestError instanceof ApiRequestError && requestError.status === 401) {
        router.push("/sign-in?next=/checkout");
        return;
      }
      if (requestError instanceof ApiRequestError && ["shipping_quote_changed", "checkout_quote_changed"].includes(requestError.message)) {
        setQuoteAttempt((current) => current + 1);
        setOrderError("Giá, ưu đãi hoặc phí giao đã thay đổi. Kiểm tra tổng mới rồi xác nhận lại.");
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
    return <Alert className="border-danger-600/20 bg-danger-50"><AlertDescription className="space-y-3">
      <p>{error}</p><Button onClick={() => void refresh()} className={primary}>Tải lại giỏ hàng</Button>
    </AlertDescription></Alert>;
  }
  if (!cart.items.length) {
    return <CheckoutMessage icon={<ShoppingBag aria-hidden="true" />} title="Giỏ hàng trống" description="Thêm sản phẩm trước khi đặt hàng.">
      <Link href="/products" className={primaryLink}>Xem sản phẩm</Link>
    </CheckoutMessage>;
  }

  const disabled = submitting || editing || mutationItemId !== null;
  return (
    <>
    {addingAddress && <Card className="mb-5 border-navy-100 bg-white px-5 shadow-sm" aria-label="Địa chỉ mới">
      <h2 className="text-h3 text-navy-900">Nhập địa chỉ mới</h2>
      <AddressEditor address={{ id: "", label: "Nhận hàng", name: state.profile?.name ?? "",
        phone: state.profile?.phone ?? "", line1: "", city: "", isDefault: false }}
        onSave={saveAddress} onCancel={() => setAddingAddress(false)} />
    </Card>}
    <form onSubmit={submit} className="grid items-start gap-6 lg:grid-cols-12">
      <Card className="min-w-0 border-navy-100 bg-white shadow-sm lg:col-span-8" aria-label="Sản phẩm trong đơn">
        <CardHeader className="border-b border-navy-100 pb-4">
          <CardTitle className="text-h3 text-navy-900">Sản phẩm trong đơn</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 wrap-anywhere text-body-sm text-fg-muted">
          {orderError && <p role="alert" className="text-danger-600">{orderError}</p>}
          {error && <p role="alert" className="text-danger-600">{error}</p>}
          {cart.items.map((item) => {
            const conflict = conflicts.find((entry) => entry.variantId === item.variant_id &&
              (entry.requested === null || entry.requested === item.quantity));
            const quotedItem = quote?.items.find((entry) => entry.variant_id === item.variant_id);
            return <article key={item.id} className="space-y-2 border-b border-navy-100 pb-4">
              <h3 className="text-h3 text-navy-900">{item.product_name}</h3>
              <p>{[item.sku, item.size, item.color].filter(Boolean).join(" · ")}</p>
              <p>{item.quantity} × {formatPrice(quotedItem?.unit_price_minor ?? item.unit_price_minor)} = {formatPrice(quotedItem?.line_subtotal_minor ?? item.line_subtotal_minor)}</p>
              {conflict && <div role="alert" className="space-y-2 text-danger-600">
                <p>{conflict.available === null ? "Phiên bản này đã ngừng bán hoặc không còn tồn tại."
                  : `Bạn chọn ${conflict.requested}, hiện còn ${conflict.available} sản phẩm có thể mua.`}</p>
                {conflict.available !== null && conflict.available > 0 &&
                  <Button type="button" disabled={disabled} variant="outline" className="min-h-11 border-navy-200 text-navy-700"
                    onClick={() => void editItem(item.id, conflict.available)}>
                    Giảm còn {conflict.available}
                  </Button>}
              </div>}
              <Button type="button" disabled={disabled} onClick={() => void editItem(item.id, null)} variant="link" className="min-h-11 px-0 text-brand-700">
                Xóa sản phẩm
              </Button>
            </article>;
          })}
          <Link href="/cart" className={textLink}>Sửa số lượng trong giỏ</Link>
        </CardContent>
      </Card>
      <Card className="min-w-0 border-navy-100 bg-white shadow-sm lg:col-span-4">
        <CardHeader className="border-b border-navy-100 pb-4">
          <CardTitle className="text-h3 text-navy-900">Địa chỉ nhận hàng</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 wrap-anywhere text-body-sm text-navy-900">
          {address ? <>
            <label className="block">Chọn địa chỉ
              <select value={address.id} onChange={(event) => setAddressChoice(event.target.value)}
                disabled={disabled} className="mt-2 block min-h-11 w-full rounded-lg border border-navy-200 bg-white px-3 focus-visible:outline-brand-600">
                {state.addresses.map((item) => <option key={item.id} value={item.id}>{item.label} — {item.line1}</option>)}
              </select>
            </label>
            <AddressDetails address={address} />
          </> : <p>Thêm địa chỉ nhận hàng để tiếp tục.</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link href="/account/addresses" className={textLink}>Quản lý địa chỉ</Link>
            <Button type="button" disabled={disabled || addingAddress} variant="outline" className="min-h-11 border-navy-200 text-navy-700"
              onClick={() => setAddingAddress(true)}>Nhập địa chỉ mới</Button>
          </div>
          <fieldset className="space-y-2" disabled={disabled || addingAddress}>
            <legend className="font-semibold">Phương thức giao hàng</legend>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-navy-100 px-3 has-checked:border-brand-200 has-checked:bg-brand-50"><input className="accent-brand-600" type="radio" name="delivery_method"
              checked={deliveryMethod === "standard"} onChange={() => setDeliveryMethod("standard")} />Giao thường</label>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-navy-100 px-3 has-checked:border-brand-200 has-checked:bg-brand-50"><input className="accent-brand-600" type="radio" name="delivery_method"
              checked={deliveryMethod === "express"} onChange={() => setDeliveryMethod("express")} />Giao nhanh</label>
          </fieldset>
          <p className="flex justify-between gap-3 font-semibold"><span>Tiền hàng trước ưu đãi</span><span>{formatPrice(quote?.subtotal_minor ?? cart.subtotal_minor)}</span></p>
          {quote ? <>
            {quote.discounts.map((discount) => <p key={discount.promotion_id} className="flex justify-between gap-3 text-brand-700">
              <span>{discount.promotion_name}</span><span>−{formatPrice(discount.amount_minor)}</span>
            </p>)}
            {!quote.discounts.length && <p className="text-caption text-fg-muted">Chưa có ưu đãi phù hợp với giỏ hàng hiện tại.</p>}
            <p className="flex justify-between gap-3"><span>Phí giao hàng</span><span>{formatPrice(quote.shipping_fee_minor)}</span></p>
            <p className="flex justify-between gap-3 font-semibold"><span>Tổng phải trả</span><span className="text-price tabular-nums text-brand-700">{formatPrice(quote.total_minor)}</span></p>
          </> : address && <p role="status">{quoteError || "Đang tính tổng tiền…"}</p>}
          {quoteError && <Button type="button" variant="outline" className="min-h-11 border-navy-200 text-navy-700" onClick={() => setQuoteAttempt((current) => current + 1)}>Tính lại tổng tiền</Button>}
          <Button type="submit" disabled={disabled || addingAddress || !address || !quote} className={`${primary} w-full`}>
            {submitting ? "Đang kiểm tra tồn kho…" : "Xác nhận và giữ hàng"} <ArrowRight aria-hidden="true" className="size-4" />
          </Button>
        </CardContent>
      </Card>
    </form>
    </>
  );
}
