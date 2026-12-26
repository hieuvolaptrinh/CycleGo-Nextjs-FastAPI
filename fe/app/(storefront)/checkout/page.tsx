import type { Metadata } from "next";
import { Checkout } from "@/components/section/user/checkout/checkout";

export const metadata: Metadata = { title: "Xác nhận đơn hàng" };

export default function CheckoutPage() {
  return <Checkout />;
}
