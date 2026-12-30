export type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data: T | null;
  errors: Array<{ field: string | null; message: string }> | null;
  code?: string;
};

export type AuthUser = {
  id: number;
  role: string;
  auth_provider?: "local" | "google" | "facebook";
  full_name: string | null;
  email: string | null;
  phone_number: string | null;
};

export type AuthResponse = {
  access_token: string;
  expiration: string;
  user_info: AuthUser;
  session_id: string;
};

export type AdminOption = { id: number; name: string; slug: string };
export type AdminBicycleSpecs = {
  frame_material: string | null;
  brake_type: string | null;
  gear_count: number | null;
  wheel_size_inches: number | string | null;
};

export type AdminProduct = {
  id: number;
  name: string;
  slug: string;
  product_type: "bicycle" | "accessory";
  is_active: boolean;
  short_description?: string | null;
  description?: string | null;
  version?: number;
  category: AdminOption;
  brand: AdminOption | null;
  bicycle_specs: AdminBicycleSpecs | null;
  image_urls: string[];
  min_price_minor: number | null;
  max_price_minor: number | null;
  variant_count: number;
  total_on_hand?: number;
  total_available?: number;
  has_orders: boolean;
};
export type AdminProductsPage = { items: AdminProduct[]; total: number; page: number; page_size: number };

export type AdminVariant = {
  id: number;
  product_id: number;
  sku: string;
  size: string | null;
  color: string | null;
  options?: Record<string, string>;
  color_hex?: string | null;
  image_urls?: string[];
  unit_price_minor: number;
  is_active: boolean;
  on_hand: number;
  reserved: number;
  available_quantity: number;
  has_orders: boolean;
};

export type AdminProductEditorVariant = {
  id?: number;
  sku: string;
  options: Record<string, string>;
  color_hex?: string | null;
  image_urls: string[];
  unit_price_minor: number;
  on_hand: number;
  is_active: boolean;
  size?: string | null;
  color?: string | null;
  reserved?: number;
  available_quantity?: number;
  has_orders?: boolean;
};

/**
 * Shared v1 contract for GET /admin/products/{id}/editor.
 * Supports flat category_id/brand_id as well as nested category/brand objects.
 */
export type AdminProductEditorData = {
  id: number;
  name: string;
  slug: string;
  product_type: "bicycle" | "accessory";
  is_active: boolean;
  short_description: string | null;
  description: string | null;
  version: number;
  category_id?: number;
  brand_id?: number | null;
  category?: AdminOption;
  brand?: AdminOption | null;
  bicycle_specs: AdminBicycleSpecs | null;
  image_urls: string[];
  variants: AdminProductEditorVariant[];
};

export type AdminProductAtomicPayload = {
  product_type?: "bicycle" | "accessory";
  name: string;
  slug: string;
  category_id: number;
  brand_id: number | null;
  is_active: boolean;
  short_description: string;
  description: string;
  image_urls: string[];
  bicycle_specs?: {
    wheel_size_inches: string | null;
    gear_count: number | null;
    brake_type: string | null;
    frame_material: string | null;
  } | null;
  version?: number;
  variants: Array<{
    id?: number;
    sku: string;
    options: Record<string, string>;
    color_hex?: string | null;
    image_urls: string[];
    unit_price_minor: number;
    on_hand: number;
    is_active: boolean;
  }>;
  deleted_variant_ids: number[];
};

export type AdminVariantDeleteResponse = {
  id: number;
  product_id: number;
  deleted: boolean;
  soft_deleted: boolean;
  is_active: boolean;
};

export type AdminInventoryUpdateResponse = {
  variant_id: number;
  product_id: number;
  sku: string;
  on_hand: number;
  reserved: number;
  available_quantity: number;
};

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

export type AdminOrderItemSnapshot = {
  variant_id: number;
  sku_at_purchase: string;
  product_name_at_purchase: string;
  size_at_purchase: string | null;
  color_at_purchase: string | null;
  options_at_purchase?: Record<string, string> | null;
  color_hex?: string | null;
  color_hex_at_purchase?: string | null;
  unit_price_minor: number;
  quantity: number;
  line_subtotal_minor: number;
};

export type AdminOrderDetail = AdminOrderSummary & {
  can_cancel: boolean;
  delivery_method: "standard" | "express";
  reservation_status: "held" | "captured" | "released" | "expired" | null;
  expires_at: string | null;
  payment_needs_review: boolean;
  recipient_phone: string;
  shipping_address_text: string;
  subtotal_minor: number;
  discount_minor: number;
  shipping_fee_minor: number;
  items: AdminOrderItemSnapshot[];
};

export type AdminOrderHistoryEntry = {
  previous_status: AdminOrderStatus;
  next_status: AdminOrderStatus;
  changed_at: string;
  changed_by_user_id: number;
  changed_by_name: string | null;
  reason: string | null;
};

export type AdminOrderStatusUpdateResponse = {
  order_code: string;
  status: string;
  completed_at: string | null;
};

export type AdminPromotionStatus = "inactive" | "upcoming" | "active" | "expired";
export type AdminPromotionKind = "sale" | "combo" | "vip";
export type AdminPromotionDiscountType = "percent" | "fixed";

export type AdminPromotion = {
  id: number;
  name: string;
  kind: AdminPromotionKind;
  discount_type: AdminPromotionDiscountType;
  discount_value: number;
  starts_at: string;
  ends_at: string | null;
  is_active: boolean;
  product_ids: number[];
  variant_ids?: number[];
  vip_tier_id?: number | null;
  min_quantity?: number;
  status: AdminPromotionStatus;
};

export type AdminPromotionsPage = {
  items: AdminPromotion[];
  page: number;
  page_size: number;
  total: number;
};

export type AdminPromotionPreviewItem = {
  variant_id: number;
  quantity: number;
};

export type AdminPromotionPreviewRequest = {
  customer_id: number;
  items: AdminPromotionPreviewItem[];
};

export type AdminPromotionDiscountInfo = {
  promotion_id: number;
  promotion_name: string;
  promotion_kind: AdminPromotionKind;
  amount_minor: number;
};

export type AdminNotAppliedReason =
  | "vip_tier_not_reached"
  | "combo_products_missing"
  | "no_eligible_items"
  | "lower_than_selected";

export type AdminNotAppliedPromotionInfo = {
  promotion_id: number;
  promotion_name: string;
  promotion_kind: AdminPromotionKind;
  reason: AdminNotAppliedReason;
};

export type AdminPromotionPreviewResponse = {
  subtotal_minor: number;
  discount_minor: number;
  total_minor: number;
  discounts: AdminPromotionDiscountInfo[];
  not_applied: AdminNotAppliedPromotionInfo[];
};
