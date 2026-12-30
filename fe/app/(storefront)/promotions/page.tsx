import type { Metadata } from "next";
import { PromotionsSection } from "@/components/section/user/promotions/promotions-section";

export const metadata: Metadata = {
  title: "Khuyến mãi xe đạp và phụ kiện",
  description: "Xem giá ưu đãi, số tiền tiết kiệm và thời hạn khuyến mãi cho xe đạp và phụ kiện tại CycleGo.",
};

export default function PromotionsPage() {
  return <PromotionsSection />;
}
