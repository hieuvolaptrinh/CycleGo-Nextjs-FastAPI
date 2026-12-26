"use client";

import { useSyncExternalStore } from "react";
import { clearAccessToken, ensureAccessToken, getAccessToken, getSessionId, isCurrentSession, subscribeToAuthChanges } from "@/lib/auth-session";
import { defaultAddress, deleteAddress, listAddresses, patchProfile, persistAddress, getPendingEmailChange, resendEmailChange, verifyEmailChange } from "@/lib/api/profile";
import { getCurrentUser, signOutWithApi, type EmailCodeDelivery } from "@/lib/api/auth";
import { customerMessage } from "./display-text";
import { ApiRequestError } from "@/lib/api/client";
import type { AuthUser } from "@/lib/types";
import { products, type Product, type Variant } from "./catalog";
import { getPromotionProgress } from "./promotions";

export type Profile = { name: string; email: string; phone?: string; authProvider?: AuthUser["auth_provider"] };
export type ProfileSaveResult = Profile & { emailVerification?: EmailCodeDelivery };

export type Address = {
  id: string;
  label: string;
  name: string;
  phone: string;
  line1: string;
  city: string;
  postalCode?: string;
  isDefault: boolean;
};

export type Delivery = "standard" | "express";
export type OrderStatus = "pending" | "failed" | "confirmed" | "shipped" | "delivered";

export type Totals = {
  subtotal: number;
  discount: number;
  shipping: number;
  grandTotal: number;
  promotion: string | null;
};

export type OrderLine = {
  variantId: string;
  slug: string;
  name: string;
  image: string;
  size?: string;
  color?: string;
  unitPrice: number;
  quantity: number;
};

export type Order = {
  code: string;
  date: string;
  lines: OrderLine[];
  total: Totals;
  address: Address;
  delivery: Delivery;
  status: OrderStatus;
  paid: boolean;
};

export type CartLine = {
  product: Product;
  variant: Variant;
  quantity: number;
  lineTotal: number;
};

type ShopState = {
  accountStatus: "idle" | "loading" | "ready" | "error";
  accountError: string;
  userId: number | null;
  profile: Profile | null;
  addresses: Address[];
  orders: Order[];
  pendingOrderCode: string | null;
  cart: Record<string, number>;
};

const storageKey = "cyclego.shop.v1";
const defaultState: ShopState = { accountStatus: "idle", accountError: "", userId: null, profile: null, addresses: [], orders: [], pendingOrderCode: null, cart: {} };
const subscriptions = new Set<() => void>();
let browserState: ShopState | undefined;

function getStoreSnapshot(): ShopState {
  if (typeof window === "undefined") return defaultState;
  if (!browserState) {
    try {
      const saved = window.localStorage.getItem(storageKey);
      const persisted = saved ? JSON.parse(saved) : {};
      browserState = { ...defaultState, cart: persisted.cart ?? {}, orders: persisted.orders ?? [],
        pendingOrderCode: persisted.pendingOrderCode ?? null, userId: persisted.userId ?? null };
    } catch {
      browserState = defaultState;
    }
  }
  return browserState!;
}

function onStorage(event: StorageEvent) {
  if (event.key !== storageKey && event.key !== null) return;
  // Only the demo cart/orders are persisted. Account details are always fetched.
  const previous = getStoreSnapshot();
  browserState = undefined;
  const persisted = getStoreSnapshot();
  browserState = { ...previous, cart: persisted.cart,
    orders: persisted.userId === previous.userId ? persisted.orders : [],
    pendingOrderCode: persisted.userId === previous.userId ? persisted.pendingOrderCode : null };
  subscriptions.forEach((listener) => listener());
}

let unsubscribeAuth: (() => void) | undefined;

function subscribe(listener: () => void) {
  if (!subscriptions.size) {
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", refreshAccountOnFocus);
    unsubscribeAuth = subscribeToAuthChanges(() => {
      if (accountSessionId && accountSessionId !== getSessionId()) {
        update((state) => ({ ...state, profile: null, addresses: [], orders: [], pendingOrderCode: null, userId: null }));
      }
      void refreshAccount();
    });
    queueMicrotask(() => {
      if (accountSessionId !== getSessionId() || getStoreSnapshot().accountStatus === "idle") void refreshAccount();
    });
  }
  subscriptions.add(listener);
  return () => {
    subscriptions.delete(listener);
    if (!subscriptions.size) {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", refreshAccountOnFocus);
      unsubscribeAuth?.();
    }
  };
}

function update(updater: (state: ShopState) => ShopState) {
  const previous = getStoreSnapshot();
  const next = updater(previous);
  if (previous === next) return;
  browserState = next;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify({ cart: next.cart, orders: next.orders, pendingOrderCode: next.pendingOrderCode, userId: next.userId }));
  } catch {
    // The demo continues in memory when browser storage is unavailable.
  }
  subscriptions.forEach((listener) => listener());
}

const catalogVariants = new Map(
  products.flatMap((product) => product.variants.map((variant) => [variant.id, { product, variant }] as const)),
);

function getCartLines(cart: ShopState["cart"]): CartLine[] {
  return Object.entries(cart).flatMap(([id, quantity]) => {
    const item = catalogVariants.get(id);
    return item ? [{ ...item, quantity, lineTotal: item.variant.price * quantity }] : [];
  });
}

export const shippingFees = { standard: 60000, express: 120000 };

export function getTotals(lines: CartLine[], delivery?: Delivery): Totals {
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const { estimatedPartsSavings: partsDiscount, estimatedComboSavings: bikeBundle } = getPromotionProgress(lines);
  const discount = Math.max(partsDiscount, bikeBundle);
  const promotion = discount === 0 ? null : bikeBundle >= partsDiscount ? "Xe đạp và bàn đạp TrailGrip" : "Mua 2 phụ kiện, giảm 10%";
  const shipping = delivery && lines.length ? shippingFees[delivery] : 0;
  return { subtotal, discount, shipping, grandTotal: subtotal - discount + shipping, promotion };
}

function setQuantity(variantId: string, quantity: number): boolean {
  const item = catalogVariants.get(variantId);
  if (!item || !Number.isInteger(quantity) || quantity < 0 || quantity > item.variant.stock) return false;
  update((state) => {
    const cart = { ...state.cart };
    if (quantity === 0) delete cart[variantId];
    else cart[variantId] = quantity;
    return { ...state, cart };
  });
  return true;
}

function addItem(variantId: string, quantity = 1) {
  if (quantity < 1) return false;
  return setQuantity(variantId, (getStoreSnapshot().cart[variantId] ?? 0) + quantity);
}

function removeItem(variantId: string) {
  return setQuantity(variantId, 0);
}

let accountSessionId: string | null | undefined;
let accountVersion = 0;

function refreshAccountOnFocus() { void refreshAccount(true); }

export async function refreshAccount(background = false) {
  const version = ++accountVersion;
  let token: string | null;
  try {
    token = await ensureAccessToken();
  } catch (error) {
    if (version === accountVersion) update((state) => ({ ...state, accountStatus: "error", accountError: customerMessage(error, "Chưa tải được tài khoản.") }));
    return;
  }
  if (version !== accountVersion) return;
  const sid = getSessionId();
  const changed = accountSessionId !== undefined && accountSessionId !== sid;
  accountSessionId = sid;
  update((state) => ({ ...state, accountStatus: token ? (background && !changed && state.profile ? "ready" : "loading") : "ready", accountError: "",
    ...(background && !changed ? {} : { profile: null, addresses: [] }),
    ...(!token || changed ? { orders: [], pendingOrderCode: null, userId: null } : {}),
  }));
  if (!token) return;
  try {
    const [user, addresses] = await Promise.all([getCurrentUser(token), listAddresses(token)]);
    if (version !== accountVersion || !isCurrentSession(token)) return;
    update((state) => ({ ...state, accountStatus: "ready", accountError: "", userId: user.id,
      profile: accountProfile(user),
      addresses, orders: state.userId === user.id ? state.orders : [],
      pendingOrderCode: state.userId === user.id ? state.pendingOrderCode : null,
    }));
  } catch (error) {
    if (version !== accountVersion || !isCurrentSession(token)) return;
    if (error instanceof ApiRequestError && error.code === "SESSION_INVALID") {
      clearSession();
      return;
    }
    update((state) => ({ ...state, accountStatus: "error", accountError: customerMessage(error, "Chưa tải được tài khoản.") }));
  }
}

export function clearSession() {
  ++accountVersion;
  update((state) => ({ ...state, profile: null, addresses: [], orders: [], pendingOrderCode: null,
    userId: null, accountStatus: "ready", accountError: "" }));
  clearAccessToken();
}

function requireToken() {
  const token = getAccessToken();
  if (!token) throw new Error("Đăng nhập để cập nhật tài khoản.");
  return token;
}

function verifySession(token: string) {
  if (!isCurrentSession(token)) throw new Error("Tài khoản đã thay đổi. Vui lòng thử lại.");
}

function accountProfile(user: AuthUser): Profile {
  return { name: user.full_name || "", email: user.email || "", phone: user.phone_number || undefined,
    authProvider: user.auth_provider };
}

async function updateProfile(profile: Profile) {
  const token = requireToken();
  const user = await patchProfile(profile, token);
  verifySession(token);
  ++accountVersion;
  const savedProfile = accountProfile(user);
  update((state) => ({ ...state, profile: savedProfile }));
  return { ...savedProfile, emailVerification: user.email_verification };
}

export async function loadPendingProfileEmailChange() {
  const token = requireToken();
  const response = await getPendingEmailChange(token);
  verifySession(token);
  return response.pending;
}

export async function resendProfileEmailChange(email: string) {
  const token = requireToken();
  const response = await resendEmailChange(email, token);
  verifySession(token);
  return response;
}

export async function confirmProfileEmailChange(email: string, code: string): Promise<Profile> {
  const token = requireToken();
  const user = await verifyEmailChange(email, code, token);
  verifySession(token);
  ++accountVersion;
  const profile = accountProfile(user);
  update((state) => ({ ...state, profile }));
  return profile;
}

export async function signOut() {
  const sid = getSessionId();
  clearSession();
  try {
    const result = await signOutWithApi(sid);
    return { revoked: result.signed_out };
  } catch {
    return { revoked: false };
  }
}

async function refreshAddresses(token: string) {
  const addresses = await listAddresses(token);
  verifySession(token);
  update((state) => ({ ...state, addresses }));
}

async function saveAddress(address: Address) {
  const token = requireToken();
  await persistAddress(address, token);
  verifySession(token);
  await refreshAddresses(token);
}

async function setDefaultAddress(id: string) {
  const token = requireToken();
  await defaultAddress(id, token);
  verifySession(token);
  await refreshAddresses(token);
}

async function removeAddress(id: string) {
  const token = requireToken();
  await deleteAddress(id, token);
  verifySession(token);
  await refreshAddresses(token);
}

function createOrder(address: Address, delivery: Delivery): string | null {
  const state = getStoreSnapshot();
  const lines = getCartLines(state.cart);
  if (!state.profile || !lines.length || !address.name.trim() || !address.phone.trim() || !address.line1.trim() || !address.city.trim()) return null;
  const orderLines = lines.map(({ product, variant, quantity }) => ({
    variantId: variant.id,
    slug: product.slug,
    name: product.name,
    image: variant.image ?? product.image,
    size: variant.size,
    color: variant.color,
    unitPrice: variant.price,
    quantity,
  }));
  const pending = state.orders.find((order) => order.code === state.pendingOrderCode);
  if (pending && !pending.paid && pending.delivery === delivery &&
    pending.address.name === address.name && pending.address.phone === address.phone &&
    pending.address.line1 === address.line1 && pending.address.city === address.city &&
    pending.address.postalCode === address.postalCode &&
    pending.lines.length === orderLines.length && pending.lines.every((line) =>
      orderLines.some((next) => next.variantId === line.variantId && next.quantity === line.quantity))) {
    return pending.code;
  }
  const code = "CG-" + crypto.randomUUID().slice(0, 8).toUpperCase();
  const order: Order = {
    code,
    date: new Date().toISOString(),
    lines: orderLines,
    total: getTotals(lines, delivery),
    address: { ...address },
    delivery,
    status: "pending",
    paid: false,
  };
  update((previous) => ({ ...previous, orders: [order, ...previous.orders], pendingOrderCode: code }));
  return code;
}

function payOrder(code: string, success: boolean): boolean {
  const state = getStoreSnapshot();
  const order = state.orders.find((entry) => entry.code === code);
  if (!order || !state.profile) return false;
  if (order.paid) return success;
  update((previous) => {
    const status = success ? "confirmed" : "failed";
    const orders = previous.orders.map((entry): Order => entry.code === code ? { ...entry, status, paid: success } : entry);
    const cart = { ...previous.cart };
    if (success) {
      for (const line of order.lines) {
        const remaining = (cart[line.variantId] ?? 0) - line.quantity;
        if (remaining > 0) cart[line.variantId] = remaining;
        else delete cart[line.variantId];
      }
    }
    const pendingOrderCode = success && previous.pendingOrderCode === code ? null : previous.pendingOrderCode;
    return { ...previous, cart, orders, pendingOrderCode };
  });
  return true;
}

function selectPendingOrder(code: string): boolean {
  const state = getStoreSnapshot();
  if (!state.profile || !state.orders.some((order) => order.code === code && !order.paid)) return false;
  update((previous) => ({ ...previous, pendingOrderCode: code }));
  return true;
}

function advanceOrder(code: string) {
  update((state) => ({
    ...state,
    orders: state.orders.map((order): Order => {
      if (order.code !== code || !order.paid) return order;
      if (order.status === "confirmed") return { ...order, status: "shipped" };
      if (order.status === "shipped") return { ...order, status: "delivered" };
      return order;
    }),
  }));
}

const getServerSnapshot = () => defaultState;
const isReady = () => !["idle", "loading"].includes(getStoreSnapshot().accountStatus);
const isServer = () => false;

export function useShop() {
  const state = useSyncExternalStore(subscribe, getStoreSnapshot, getServerSnapshot);
  const ready = useSyncExternalStore(subscribe, isReady, isServer);
  const lines = getCartLines(state.cart);
  return {
    state, ready, lines, total: getTotals(lines), count: lines.reduce((sum, line) => sum + line.quantity, 0),
    addItem, setQuantity, removeItem, signOut, updateProfile, refreshAccount,
    saveAddress, setDefaultAddress, removeAddress, createOrder, payOrder, selectPendingOrder, advanceOrder,
  };
}
