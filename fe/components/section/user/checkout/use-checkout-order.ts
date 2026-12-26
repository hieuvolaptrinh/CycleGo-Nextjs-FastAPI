"use client";

import { customerMessage } from "@/lib/storefront/display-text";
import { useCallback, useEffect, useRef, useState } from "react";
import { getOrder, type CustomerOrderDetail } from "@/lib/api/orders";
import { ApiRequestError } from "@/lib/api/client";
import { getAccessToken, isCurrentSession, subscribeToAuthChanges } from "@/lib/auth-session";
import { clearCheckoutAttempt } from "@/lib/checkout-attempt";
import { checkoutPaymentState } from "@/lib/checkout-payment-state";

type OrderState = {
  data: CustomerOrderDetail | null;
  status: "loading" | "ready" | "unauthenticated" | "error";
  error: string;
};

export function useCheckoutOrder(code: string, poll = false) {
  const [state, setState] = useState<OrderState>({ data: null, status: "loading", error: "" });
  const requests = useRef({ version: 0 });
  const polls = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++requests.current.version;
    const token = getAccessToken();
    if (!token) {
      setState({ data: null, status: "unauthenticated", error: "" });
      return;
    }
    if (!code) {
      setState({ data: null, status: "error", error: "Chọn một đơn hàng để tiếp tục." });
      return;
    }
    try {
      const data = await getOrder(token, code);
      if (request !== requests.current.version || !isCurrentSession(token)) return;
      if (checkoutPaymentState(data) !== "pending") {
        try { clearCheckoutAttempt(code); } catch { /* Order state remains available if browser storage is blocked. */ }
      }
      setState({ data, status: "ready", error: "" });
    } catch (error) {
      if (request !== requests.current.version || !isCurrentSession(token)) return;
      const unauthenticated = error instanceof ApiRequestError && (error.status === 401 || error.code === "SESSION_INVALID");
      setState({ data: null, status: unauthenticated ? "unauthenticated" : "error",
        error: customerMessage(error, "Chưa tải được đơn hàng.") });
    }
  }, [code]);

  useEffect(() => {
    const requestState = requests.current;
    polls.current = 0;
    const timer = window.setTimeout(() => void refresh(), 0);
    const onReturn = () => { if (!document.hidden) void refresh(); };
    const unsubscribe = subscribeToAuthChanges(() => {
      setState({ data: null, status: "loading", error: "" });
      void refresh();
    });
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      ++requestState.version;
      window.clearTimeout(timer);
      unsubscribe();
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [refresh]);

  useEffect(() => {
    if (!poll || !state.data || checkoutPaymentState(state.data) !== "pending" || polls.current >= 15) return;
    const timer = window.setTimeout(() => {
      if (!document.hidden) {
        ++polls.current;
        void refresh();
      }
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [poll, state.data, refresh]);

  useEffect(() => {
    if (state.data?.reservation_status !== "held" || !state.data.expires_at) return;
    const delay = Math.max(1000, Date.parse(state.data.expires_at) - Date.now() + 1000);
    const timer = window.setTimeout(() => { if (!document.hidden) void refresh(); }, delay);
    return () => window.clearTimeout(timer);
  }, [state.data?.reservation_status, state.data?.expires_at, refresh]);

  if (state.data && state.data.order_code !== code) {
    return { data: null, status: "loading" as const, error: "", refresh };
  }
  return { ...state, refresh };
}
