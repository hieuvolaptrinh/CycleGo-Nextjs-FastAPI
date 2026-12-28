"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiRequestError } from "./api/client";
import { getOrder, type CustomerOrderDetail } from "./api/orders";
import { ensureAccessToken, isCurrentSession, subscribeToAuthChanges } from "./auth-session";
import { clearCheckoutAttempt } from "./checkout-attempt";
import { checkoutPaymentState } from "./checkout-payment-state";
import { paymentState } from "./payment";

type DetailState = {
  data: CustomerOrderDetail | null;
  error: string | null;
  status: "loading" | "ready" | "unauthenticated" | "error";
  deadline: number | null;
  payment: ReturnType<typeof paymentState> | null;
};

const initial: DetailState = { deadline: null, data: null, error: null, status: "loading", payment: null };

export function useOrderDetail(code: string) {
  const [state, setState] = useState(initial);
  const active = useRef<AbortController | null>(null);
  const cancel = useCallback(() => active.current?.abort(), []);

  const refresh = useCallback(async (background = false) => {
    cancel();
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    if (!background) setState(initial);
    try {
      const token = await ensureAccessToken();
      if (signal.aborted) return;
      if (!token) {
        setState({ ...initial, status: "unauthenticated" });
        return;
      }
      const data = await getOrder(token, code, AbortSignal.any([signal, AbortSignal.timeout(15_000)]));
      if (signal.aborted || !isCurrentSession(token)) return;
      if (data.order_code !== code) throw new Error("Order mismatch");
      if (data.payment_status !== "PENDING" && checkoutPaymentState(data) !== "pending") {
        try { clearCheckoutAttempt(code); } catch { /* Order state remains available if browser storage is blocked. */ }
      }
      const serverNow = Date.parse(data.server_time);
      if (!Number.isFinite(serverNow)) throw new Error("Missing server time");
      const remaining = data.expires_at ? Date.parse(data.expires_at) - serverNow : 0;
      const deadline = remaining > 0 ? performance.now() + remaining : null;
      setState({ data, error: null, status: "ready", deadline, payment: paymentState(data, serverNow) });
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof ApiRequestError && (error.status === 401 || error.code === "SESSION_INVALID")) {
        setState({ ...initial, status: "unauthenticated" });
        return;
      }
      const message = error instanceof ApiRequestError && error.status === 404
        ? "Không tìm thấy đơn hàng." : "Chưa tải được đơn hàng. Vui lòng thử lại.";
      setState(current => background && current.data && !(error instanceof ApiRequestError && error.status === 404)
        ? { ...current, error: message } : { ...initial, status: "error", error: message });
    }
  }, [code, cancel]);

  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0);
    const unsubscribe = subscribeToAuthChanges(() => void refresh());
    const onReturn = () => { if (!document.hidden) void refresh(true); };
    const onRestore = (event: PageTransitionEvent) => { if (event.persisted) onReturn(); };
    window.addEventListener("focus", onReturn);
    window.addEventListener("pageshow", onRestore);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      cancel();
      window.clearTimeout(timer);
      unsubscribe();
      window.removeEventListener("focus", onReturn);
      window.removeEventListener("pageshow", onRestore);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [refresh, cancel]);

  useEffect(() => {
    const { payment, deadline } = state;
    if (!payment || !["pending", "open", "unpaid", "failed"].includes(payment)) return;
    const delay = payment === "pending" ? 3000 : 15000;
    const poll = window.setTimeout(() => {
      if (!document.hidden && !active.current?.signal.aborted) void refresh(true);
    }, delay);
    const expiry = deadline === null ? undefined : window.setTimeout(() => {
      // Lock actions immediately. Only the fresh server response may declare expiry.
      setState(current => ({ ...current, payment: "pending", deadline: null }));
      void refresh(true);
    }, Math.max(0, deadline - performance.now()));
    return () => {
      window.clearTimeout(poll);
      window.clearTimeout(expiry);
    };
  }, [state, refresh]);

  return { ...state, refresh };
}
