import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutFrame, CheckoutLoading } from "@/components/section/user/checkout/checkout-ui";
import { CheckoutResult } from "@/components/section/user/checkout/result";

export const metadata: Metadata = { title: "Kết quả thanh toán" };

async function Receipt({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <CheckoutResult key={code} code={code} />;
}

export default function CheckoutResultPage({ params }: PageProps<"/checkout/result/[code]">) {
  return (
    <CheckoutFrame step={2} title="Kết quả thanh toán">
      <Suspense fallback={<CheckoutLoading />}>
        <Receipt params={params} />
      </Suspense>
    </CheckoutFrame>
  );
}
