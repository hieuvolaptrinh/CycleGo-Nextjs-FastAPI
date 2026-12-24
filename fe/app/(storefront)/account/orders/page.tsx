import type { Metadata } from "next";
import { AccountShell } from "@/components/section/user/account/account-shell";
import { OrderHistory } from "@/components/section/user/account/orders";

export const metadata: Metadata = { title: "Lịch sử đơn hàng" };

export default function OrdersPage() {
  return <AccountShell><OrderHistory /></AccountShell>;
}
