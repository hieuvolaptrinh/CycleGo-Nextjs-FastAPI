import type { Metadata } from "next";
import { OrderDetail } from "@/components/section/user/account/orders";

export const metadata: Metadata = { title: "Hóa đơn" };

export default async function InvoicePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <OrderDetail code={code} invoice />;
}
