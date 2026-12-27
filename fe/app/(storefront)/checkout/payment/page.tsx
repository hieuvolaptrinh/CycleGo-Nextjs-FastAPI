import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutFrame, CheckoutLoading } from "@/components/section/user/checkout/checkout-ui";
import { CheckoutPayment } from "@/components/section/user/checkout/payment";

export const metadata: Metadata = { title: "Thanh toán" };

export default function CheckoutPaymentPage() {
  return (
    <CheckoutFrame step={1} title="Thanh toán">
      <Suspense fallback={<CheckoutLoading />}>
        <CheckoutPayment />
      </Suspense>
    </CheckoutFrame>
  );
}
