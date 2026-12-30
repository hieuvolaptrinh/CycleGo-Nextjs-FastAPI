const vndFormat = new Intl.NumberFormat("vi-VN");

export type AdminVipTier = {
  id: number;
  code: string;
  min_completed_spend_minor: number;
};

export type AdminCustomerSummary = {
  id: number;
  full_name: string | null;
  email: string | null;
  phone_number: string | null;
  created_at?: string | null;
  group_id?: number | null;
  order_count: number;
  total_spent_minor: number;
  vip_tier: AdminVipTier | null;
};

export type AdminCustomerDetail = AdminCustomerSummary;

export type AdminCustomerPage = {
  items: AdminCustomerSummary[];
  page: number;
  page_size: number;
  total: number;
};

export type VipTierDisplayMeta = {
  code: string;
  label: string;
  tone: "vip" | "member";
  thresholdHint: string;
};

export function adminCustomerListPath(query: string, page = 1, pageSize = 20): string {
  const params = new URLSearchParams({
    page: String(Math.max(1, page)),
    page_size: String(pageSize),
  });
  const trimmed = query.trim();
  if (trimmed) {
    params.set("q", trimmed);
  }
  return `customers?${params.toString()}`;
}

export function customerDisplayName(
  customer: Pick<AdminCustomerSummary, "id" | "full_name" | "email">,
): string {
  return customer.full_name?.trim() || customer.email?.trim() || `Khách hàng #${customer.id}`;
}

export function vipTierMeta(tier: AdminVipTier | null | undefined): VipTierDisplayMeta {
  if (!tier) {
    return {
      code: "MEMBER",
      label: "Mặc định",
      tone: "member",
      thresholdHint: "Chưa đạt ngưỡng VIP",
    };
  }
  const code = tier.code.trim().toUpperCase();
  const isDefault = code === "MEMBER" || tier.min_completed_spend_minor <= 0;
  if (isDefault) {
    return {
      code,
      label: code === "MEMBER" ? "Thành viên" : code,
      tone: "member",
      thresholdHint: "Hạng mặc định",
    };
  }
  return {
    code,
    label: code,
    tone: "vip",
    thresholdHint: `Ngưỡng từ ${vndFormat.format(tier.min_completed_spend_minor)} ₫`,
  };
}

export function customerEmptyMessage(query: string): string {
  const trimmed = query.trim();
  return trimmed
    ? `Không tìm thấy khách hàng nào khớp “${trimmed}”.`
    : "Chưa có khách hàng ở trang này.";
}
