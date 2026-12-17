import type { Metadata } from "next";
import { OrderHistory } from "@/components/section/user/account/orders";

export const metadata: Metadata = { title: "Order history" };

export default function OrdersPage() {
  return <OrderHistory />;
}
