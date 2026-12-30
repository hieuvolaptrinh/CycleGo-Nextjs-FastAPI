import { adminApi } from "../api";
import type {
  AdminInventoryUpdateResponse,
  AdminPromotionPreviewRequest,
  AdminPromotionPreviewResponse,
  AdminVariant,
} from "../types";

export type AdminNoteInfo = {
  id: number;
  admin_id: number;
  body: string;
  created_at: string;
};

export type AdminCustomerGroup = {
  id: number;
  name: string;
};

export type AdminVipTierRecord = {
  id: number;
  code: string;
  min_completed_spend_minor: number;
};

export type AdminInventoryMovement = {
  id: number;
  variant_id: number;
  sku: string;
  on_hand_before: number;
  on_hand_after: number;
  reserved_before: number;
  reserved_after: number;
  created_at: string;
};

export type BulkStockItemInput = {
  sku: string;
  on_hand: number;
};

// Order & Customer server-backed notes
export const listOrderNotes = (orderCode: string, signal?: AbortSignal) =>
  adminApi.get<AdminNoteInfo[]>(`orders/${encodeURIComponent(orderCode)}/notes`, { signal });

export const addOrderNote = (orderCode: string, body: string) =>
  adminApi.post<AdminNoteInfo>(`orders/${encodeURIComponent(orderCode)}/notes`, { body });

export const listCustomerNotes = (customerId: number, signal?: AbortSignal) =>
  adminApi.get<AdminNoteInfo[]>(`customers/${customerId}/notes`, { signal });

export const addCustomerNote = (customerId: number, body: string) =>
  adminApi.post<AdminNoteInfo>(`customers/${customerId}/notes`, { body });

// Customer groups CRUD & assignment
export const listCustomerGroups = (signal?: AbortSignal) =>
  adminApi.get<AdminCustomerGroup[]>("customer-groups", { signal });

export const createCustomerGroup = (name: string) =>
  adminApi.post<AdminCustomerGroup>("customer-groups", { name });

export const updateCustomerGroup = (id: number, name: string) =>
  adminApi.patch<AdminCustomerGroup>(`customer-groups/${id}`, { name });

export const deleteCustomerGroup = (id: number) =>
  adminApi.delete<{ id: number; deleted: boolean }>(`customer-groups/${id}`);

export const assignCustomerGroup = (customerId: number, groupId: number | null) =>
  adminApi.patch<{ customer_id: number; group_id: number | null }>(
    `customers/${customerId}/group`,
    { group_id: groupId },
  );

// VIP tiers CRUD
export const listVipTiers = (signal?: AbortSignal) =>
  adminApi.get<AdminVipTierRecord[]>("vip-tiers", { signal });

export const createVipTier = (payload: { code: string; min_completed_spend_minor: number }) =>
  adminApi.post<AdminVipTierRecord>("vip-tiers", payload);

export const updateVipTier = (
  id: number,
  payload: { code: string; min_completed_spend_minor: number },
) => adminApi.patch<AdminVipTierRecord>(`vip-tiers/${id}`, payload);

export const deleteVipTier = (id: number) =>
  adminApi.delete<{ id: number; deleted: boolean }>(`vip-tiers/${id}`);

// Inventory movements & bulk stock update
export function inventoryMovementsPath(params?: {
  sku?: string;
  limit?: number;
  before?: number;
}): string {
  const qs = new URLSearchParams();
  if (params?.sku?.trim()) qs.set("sku", params.sku.trim());
  if (params?.limit) qs.set("limit", String(Math.min(200, Math.max(1, params.limit))));
  if (params?.before) qs.set("before", String(params.before));
  const query = qs.toString();
  return query ? `inventory/movements?${query}` : "inventory/movements";
}

export const listInventoryMovements = (
  params?: { sku?: string; limit?: number; before?: number },
  signal?: AbortSignal,
) => adminApi.get<AdminInventoryMovement[]>(inventoryMovementsPath(params), { signal });

export const bulkUpdateInventory = (items: BulkStockItemInput[]) =>
  adminApi.post<AdminInventoryUpdateResponse[]>("inventory/bulk", { items });

// Product variants for SKU targeting & promotion preview
export const listProductVariants = (productId: number, signal?: AbortSignal) =>
  adminApi.get<AdminVariant[]>(`products/${productId}/variants`, { signal });

// Promotion checkout preview simulator
export const previewAdminPromotions = (payload: AdminPromotionPreviewRequest) =>
  adminApi.post<AdminPromotionPreviewResponse>("promotions/preview", payload);
