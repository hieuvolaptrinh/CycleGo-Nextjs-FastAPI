import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutFrame, CheckoutLoading } from "@/components/section/user/checkout/checkout-ui";
import { CheckoutResult } from "@/components/section/user/checkout/result";

export const metadata: Metadata = { title: "Order receipt | CycleGo" };

async function Receipt({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <CheckoutResult code={code} />;
}

export default function CheckoutResultPage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <CheckoutFrame step={2} title="Order receipt">
      <Suspense fallback={<CheckoutLoading />}>
        <Receipt params={params} />
      </Suspense>
    </CheckoutFrame>
  );
}
