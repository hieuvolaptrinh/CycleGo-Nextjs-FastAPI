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

export type AdminOrderStatus =
  | "PENDING_PAYMENT"
  | "PAID"
  | "PROCESSING"
  | "SHIPPING"
  | "COMPLETED"
  | "CANCELLED";

export type AdminOrderCustomerSummary = {
  id: number;
  email: string | null;
  full_name: string | null;
};

export type AdminOrderSummary = {
  order_code: string;
  status: string;
  payment_status: string | null;
  created_at: string;
  completed_at: string | null;
  currency: string;
  total_minor: number;
  item_count: number;
  recipient_name: string;
  customer: AdminOrderCustomerSummary;
};

export type AdminOrdersPage = {
  items: AdminOrderSummary[];
  page: number;
  page_size: number;
  total: number;
};
