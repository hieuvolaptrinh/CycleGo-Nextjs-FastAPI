"use client";

import { ArrowRight, LockKeyhole, MapPin, Plus, ShoppingBag, Truck, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { formatPrice } from "@/lib/storefront/catalog";
import { getTotals, shippingFees, useShop, type Address, type Order } from "@/lib/storefront/store";
import {
  AddressDetails, CheckoutFrame, CheckoutGate, CheckoutMessage, ReviewItems, deliveryOptions,
} from "./checkout-ui";
import styles from "./checkout.module.css";

type Delivery = Order["delivery"];

const demoAddress: Address = {
  id: "checkout-demo-address",
  label: "Demo address",
  name: "Alex Nguyen",
  phone: "0900 000 000",
  line1: "12 Demo Lane, District 1",
  city: "Ho Chi Minh City",
  isDefault: false,
};

const addressFields = [
  { name: "name", label: "Full name", autoComplete: "shipping name", type: "text", maxLength: 80 },
  { name: "phone", label: "Phone number", autoComplete: "shipping tel", type: "tel", maxLength: 32 },
  { name: "line1", label: "Street address", autoComplete: "shipping address-line1", type: "text", maxLength: 150 },
  { name: "city", label: "City or province", autoComplete: "shipping address-level1", type: "text", maxLength: 80 },
  { name: "postalCode", label: "Postal code", autoComplete: "shipping postal-code", type: "text", maxLength: 10 },
] as const;

type AddressField = (typeof addressFields)[number]["name"];
type AddressErrors = Partial<Record<AddressField, string>>;

export function Checkout() {
  const shop = useShop();
  return (
    <CheckoutFrame step={0} title="Checkout" description="Choose where and how to send your order.">
      <CheckoutGate ready={shop.ready} signedIn={Boolean(shop.state.profile)}>
        {shop.lines.length ? <CheckoutForm shop={shop} /> : (
          <CheckoutMessage icon={<ShoppingBag aria-hidden="true" />} title="Your cart is empty" description="Add an item to your cart to check out.">
            <Link href="/products" className={styles.primary}>Browse products</Link>
          </CheckoutMessage>
        )}
      </CheckoutGate>
    </CheckoutFrame>
  );
}

function CheckoutForm({ shop }: { shop: ReturnType<typeof useShop> }) {
  const router = useRouter();
  const [addressChoice, setAddressChoice] = useState<string | null>(null);
  const [delivery, setDelivery] = useState<Delivery>("standard");
  const [errors, setErrors] = useState<AddressErrors>({});
  const [orderError, setOrderError] = useState("");
  const [submitting, startTransition] = useTransition();

  const addresses = shop.state.addresses.length ? shop.state.addresses : [demoAddress];
  const savedAddress = addresses.find((address) => address.id === addressChoice) ??
    (addressChoice === "" ? undefined : addresses.find((address) => address.isDefault) ?? addresses[0]);
  const total = getTotals(shop.lines, delivery);
  const itemCount = shop.lines.reduce((count, line) => count + line.quantity, 0);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setOrderError("");

    let shippingAddress = savedAddress;
    if (!shippingAddress) {
      const form = event.currentTarget;
      const fields = new FormData(form);
      const name = String(fields.get("name") ?? "").trim();
      const phone = String(fields.get("phone") ?? "").trim();
      const line1 = String(fields.get("line1") ?? "").trim();
      const city = String(fields.get("city") ?? "").trim();
      const postalCode = String(fields.get("postalCode") ?? "").trim();
      const phoneDigits = phone.replace(/\D/g, "");
      const nextErrors: AddressErrors = {};

      if (name.length < 2 || !/\p{L}/u.test(name)) nextErrors.name = "Enter the recipient’s full name.";
      if (!/^\+?[\d ().-]+$/.test(phone) || phoneDigits.length < 8 || phoneDigits.length > 15) {
        nextErrors.phone = "Enter a valid phone number with 8 to 15 digits.";
      }
      if (line1.length < 5) nextErrors.line1 = "Enter the street address, including the house or building number.";
      if (city.length < 2 || !/\p{L}/u.test(city)) nextErrors.city = "Enter a city or province.";
      if (postalCode && !/^[a-z\d][a-z\d -]{1,8}[a-z\d]$/i.test(postalCode)) {
        nextErrors.postalCode = "Enter a valid postal code or leave this field empty.";
      }

      setErrors(nextErrors);
      const firstInvalidField = addressFields.find(({ name }) => nextErrors[name]);
      if (firstInvalidField) {
        const input = form.elements.namedItem(firstInvalidField.name);
        if (input instanceof HTMLInputElement) input.focus();
        return;
      }

      shippingAddress = {
        id: crypto.randomUUID(), label: "Shipping address", name, phone, line1, city,
        postalCode: postalCode || undefined, isDefault: false,
      };
    }

    const code = shop.createOrder(shippingAddress, delivery);
    if (!code) {
      setOrderError("We couldn’t prepare your order. Review your cart and try again.");
      return;
    }
    startTransition(() => router.push("/checkout/payment"));
  }

  return (
    <form noValidate onSubmit={submit} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,25rem)] lg:items-start lg:gap-7">
      <div className="grid gap-5">
        <section aria-labelledby="shipping-address-heading" className={`${styles.card} p-5 sm:p-6`}>
          <div className="mb-5 flex items-center gap-3">
            <span className={`${styles.tint} grid size-10 place-items-center rounded-lg`}><MapPin className="size-5" aria-hidden="true" /></span>
            <h2 id="shipping-address-heading" className={`${styles.heading} text-xl font-semibold tracking-tight`}>Shipping address</h2>
          </div>
          <fieldset aria-labelledby="shipping-address-heading" className="grid gap-2.5">
            {addresses.map((address) => (
              <label key={address.id} className={`${styles.choice} flex items-start gap-3 p-3.5`}>
                <input type="radio" name="address" className="mt-1.5 size-4 shrink-0" checked={address.id === savedAddress?.id} onChange={() => setAddressChoice(address.id)} />
                <span className="min-w-0 break-words">
                  <span className="mb-1 flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {address.label}
                    {address.isDefault && <span className={`${styles.tint} rounded px-2 py-0.5 text-xs`}>Default</span>}
                  </span>
                  <AddressDetails address={address} />
                </span>
              </label>
            ))}
            <label className={`${styles.choice} flex min-h-12 items-center gap-3 px-3.5 py-2.5 text-sm font-semibold`}>
              <input type="radio" name="address" className="size-4 shrink-0" checked={!savedAddress} onChange={() => setAddressChoice("")} />
              <Plus className="size-4" aria-hidden="true" /> Enter a new address
            </label>
          </fieldset>
          <fieldset hidden={Boolean(savedAddress)} disabled={Boolean(savedAddress)} aria-label="New address">
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {addressFields.map((field) => {
                const id = `checkout-${field.name}`;
                const required = field.name !== "postalCode";
                const error = errors[field.name];

                return (
                  <div key={field.name} className={field.name === "line1" ? "sm:col-span-2" : undefined}>
                    <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
                      {field.label} {required ? <span className={styles.error} aria-hidden="true">*</span> : <span className={`${styles.muted} text-xs`}>(optional)</span>}
                    </label>
                    <input id={id} name={field.name} type={field.type} autoComplete={field.autoComplete} maxLength={field.maxLength}
                      required={required} aria-invalid={Boolean(error)}
                      aria-describedby={error ? `${id}-error` : undefined} className={styles.field}
                      onChange={() => { if (error) setErrors((previous) => ({ ...previous, [field.name]: undefined })); }} />
                    {error && <p id={`${id}-error`} role="alert" className={`${styles.error} mt-1 text-xs`}>{error}</p>}
                  </div>
                );
              })}
            </div>
          </fieldset>
        </section>

        <section aria-labelledby="delivery-heading" className={`${styles.card} p-5 sm:p-6`}>
          <div className="mb-5 flex items-center gap-3">
            <span className={`${styles.tint} grid size-10 place-items-center rounded-lg`}><Truck className="size-5" aria-hidden="true" /></span>
            <h2 id="delivery-heading" className={`${styles.heading} text-xl font-semibold tracking-tight`}>Delivery method</h2>
          </div>
          <fieldset aria-labelledby="delivery-heading" className="grid gap-2.5">
            {(["standard", "express"] as const).map((method) => (
              <label key={method} className={`${styles.choice} flex items-center gap-3 p-3.5 text-sm`}>
                <input type="radio" name="delivery" className="size-4 shrink-0" checked={method === delivery} onChange={() => setDelivery(method)} />
                <span className="flex-1">
                  <span className="flex items-center gap-1.5 font-semibold">
                    {deliveryOptions[method].label}
                    {method === "express" && <Zap className={`${styles.heading} size-3.5`} aria-hidden="true" />}
                  </span>
                  <span className={`${styles.muted} mt-0.5 block text-xs`}>{deliveryOptions[method].days}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{formatPrice(shippingFees[method])}</span>
              </label>
            ))}
          </fieldset>
        </section>
      </div>

      <aside aria-labelledby="order-review-heading" className={`${styles.card} p-5 sm:p-6`}>
        <div className="flex items-center justify-between gap-3">
          <h2 id="order-review-heading" className={`${styles.heading} text-xl font-semibold tracking-tight`}>Order review</h2>
          <Link href="/cart" className={`${styles.link} text-sm`}>Edit cart</Link>
        </div>
        <p className={`${styles.muted} mt-1 text-sm`}>{itemCount} {itemCount === 1 ? "item" : "items"}</p>
        <div className="mt-3">
          <ReviewItems items={shop.lines.map(({ product, variant, quantity, lineTotal }) => ({
            id: variant.id, name: product.name, size: variant.size, color: variant.color, quantity, price: lineTotal,
          }))} />
        </div>
        <dl className="grid gap-2.5 border-t border-zinc-100 pt-4 text-sm tabular-nums">
          <div className="flex justify-between gap-3"><dt className={styles.muted}>Subtotal</dt><dd>{formatPrice(total.subtotal)}</dd></div>
          {total.discount > 0 && (
            <div className={`${styles.heading} flex justify-between gap-3`}><dt>Discount</dt><dd>−{formatPrice(total.discount)}</dd></div>
          )}
          <div className="flex justify-between gap-3"><dt className={styles.muted}>Delivery</dt><dd>{formatPrice(total.shipping)}</dd></div>
          <div className="mt-1 flex items-center justify-between gap-3 border-t border-zinc-100 pt-3 font-semibold">
            <dt>Total</dt><dd className={`${styles.heading} text-xl`}>{formatPrice(total.grandTotal)}</dd>
          </div>
        </dl>
        {orderError && <p role="alert" className={`${styles.error} mt-4 text-sm`}>{orderError}</p>}
        <button type="submit" disabled={submitting} className={`${styles.primary} mt-5 w-full`}>
          {submitting ? "Preparing your order…" : "Continue to payment"} <ArrowRight className="size-4" aria-hidden="true" />
        </button>
        <p className={`${styles.muted} mt-3 flex items-center justify-center gap-1.5 text-center text-xs`}>
          <LockKeyhole className="size-3.5" aria-hidden="true" /> Demo checkout · no real charges
        </p>
      </aside>
    </form>
  );
}
