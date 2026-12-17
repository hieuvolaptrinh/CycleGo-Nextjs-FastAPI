import type { Metadata } from "next"

import { PromotionsSection } from "@/components/section/user/promotions/promotions-section"

export const metadata: Metadata = {
  title: "Promotions & Deals | CycleGo",
  description:
    "Save 10% on 2+ eligible bike parts or ₫200,000 when pairing any bike with TrailGrip Pedals. Strongest discount applies automatically.",
}

export default function PromotionsPage() {
  return <PromotionsSection />
}
