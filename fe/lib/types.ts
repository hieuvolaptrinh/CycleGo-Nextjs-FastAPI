export type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data: T | null;
  errors: Array<{ field: string | null; message: string }> | null;
};

export type AuthUser = {
  id: number;
  role: string;
  full_name: string | null;
  email: string | null;
  phone_number: string | null;
};

export type AuthResponse = {
  access_token: string;
  expiration: string;
  user_info: AuthUser;
};

export type AdminOption = { id: number; name: string; slug: string };
export type AdminProduct = {
  id: number;
  name: string;
  slug: string;
  product_type: "bicycle" | "accessory";
  is_active: boolean;
  category: AdminOption;
  brand: AdminOption | null;
  bicycle_specs: {
    frame_material: string | null;
    brake_type: string | null;
    gear_count: number | null;
    wheel_size_inches: number | string | null;
  } | null;
  image_urls: string[];
  min_price_minor: number | null;
  max_price_minor: number | null;
  variant_count: number;
  has_orders: boolean;
};
export type AdminProductsPage = { items: AdminProduct[]; total: number; page: number; page_size: number };

export type AdminPromotionStatus = "inactive" | "upcoming" | "active" | "expired";

export type AdminPromotion = {
  id: number;
  name: string;
  kind: "sale";
  discount_type: "percent";
  discount_value: number;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  product_ids: number[];
  status: AdminPromotionStatus;
};

export type AdminPromotionsPage = {
  items: AdminPromotion[];
  page: number;
  page_size: number;
  total: number;
};
