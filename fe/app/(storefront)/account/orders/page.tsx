import type { Metadata } from "next";
import { OrderHistory } from "@/components/section/user/account/orders";

export const metadata: Metadata = { title: "Lịch sử đơn hàng" };

export default function OrdersPage() {
  return <OrderHistory />;
}
