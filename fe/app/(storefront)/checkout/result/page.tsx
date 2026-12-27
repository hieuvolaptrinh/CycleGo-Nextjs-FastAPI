import { Suspense } from "react";
import { CheckoutFrame, CheckoutLoading } from "@/components/section/user/checkout/checkout-ui";
import { StripeReturn } from "@/components/section/user/checkout/result";

export const metadata = { title: "Kết quả thanh toán" };

export default function StripeReturnPage() {
  return (
    <CheckoutFrame step={2} title="Kết quả thanh toán">
      <Suspense fallback={<CheckoutLoading />}>
        <StripeReturn />
      </Suspense>
    </CheckoutFrame>
  );
}
