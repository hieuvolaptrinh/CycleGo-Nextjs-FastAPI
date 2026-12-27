import type { Metadata } from "next"

import { CartSection } from "@/components/section/user/cart/cart-section"

export const metadata: Metadata = {
  title: "Giỏ hàng",
  description:
    "Kiểm tra xe đạp, phụ kiện và ưu đãi trong giỏ trước khi xác nhận đơn hàng.",
}

export default function CartPage() {
  return <CartSection />
}
