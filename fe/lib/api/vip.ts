import { apiRequest } from "./client"

export type VipTier = { id: number; code: string; min_completed_spend_minor: number }

export type VipTierResponse = {
  /** null khi chưa đạt ngưỡng hạng nào. */
  tier: VipTier | null
  total_completed_spend_minor: number
}

export function getMyVipTier(accessToken: string, signal?: AbortSignal) {
  return apiRequest<VipTierResponse>("/me/vip-tier", { signal }, accessToken)
}
