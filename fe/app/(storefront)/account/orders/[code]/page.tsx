import type { Metadata } from "next";
import { AccountShell } from "@/components/section/user/account/account-shell";
import { OrderDetail } from "@/components/section/user/account/orders";

export const metadata: Metadata = { title: "Chi tiết đơn hàng" };

export default async function OrderPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <AccountShell compact><OrderDetail code={code} /></AccountShell>;
}
