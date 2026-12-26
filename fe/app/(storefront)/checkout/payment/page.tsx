import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutFrame, CheckoutLoading } from "@/components/section/user/checkout/checkout-ui";
import { CheckoutPayment } from "@/components/section/user/checkout/payment";

export const metadata: Metadata = { title: "Thanh toán" };

async function Payment({ searchParams }: { searchParams: Promise<{ order_code?: string; cancelled?: string }> }) {
  const params = await searchParams;
  const code = typeof params.order_code === "string" ? params.order_code : "";
  return <CheckoutPayment key={code} code={code} cancelled={params.cancelled === "1"} />;
}

export default function CheckoutPaymentPage({ searchParams }: { searchParams: Promise<{ order_code?: string; cancelled?: string }> }) {
  return (
    <CheckoutFrame step={1} title="Thanh toán">
      <Suspense fallback={<CheckoutLoading />}><Payment searchParams={searchParams} /></Suspense>
    </CheckoutFrame>
  );
}
