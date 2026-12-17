import type { Metadata } from "next";
import { OrderDetail } from "@/components/section/user/account/orders";

export const metadata: Metadata = { title: "Order details" };

export default async function OrderPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <OrderDetail code={code} />;
}
