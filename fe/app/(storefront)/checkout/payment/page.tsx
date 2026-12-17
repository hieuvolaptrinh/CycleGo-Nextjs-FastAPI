import type { Metadata } from "next";
import { CheckoutFrame } from "@/components/section/user/checkout/checkout-ui";
import { CheckoutPayment } from "@/components/section/user/checkout/payment";

export const metadata: Metadata = { title: "Demo payment | CycleGo" };

export default function CheckoutPaymentPage() {
  return (
    <CheckoutFrame step={1} title="Payment">
      <CheckoutPayment />
    </CheckoutFrame>
  );
}
