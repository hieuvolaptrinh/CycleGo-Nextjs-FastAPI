import type { Metadata } from "next"

import { CartSection } from "@/components/section/user/cart/cart-section"

export const metadata: Metadata = {
  title: "Shopping Cart | CycleGo",
  description:
    "Review your CycleGo bikes and parts, see automatic promotion savings, and proceed to checkout.",
}

export default function CartPage() {
  return <CartSection />
}
