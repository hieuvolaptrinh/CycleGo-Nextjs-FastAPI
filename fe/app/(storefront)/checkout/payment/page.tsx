import type { Metadata } from "next";
import { CheckoutFrame } from "@/components/section/user/checkout/checkout-ui";
import { CheckoutPayment } from "@/components/section/user/checkout/payment";

export const metadata: Metadata = { title: "Thanh toán mô phỏng" };

export default function CheckoutPaymentPage() {
  return (
    <CheckoutFrame step={1} title="Thanh toán">
      <CheckoutPayment />
    </CheckoutFrame>
  );
}
