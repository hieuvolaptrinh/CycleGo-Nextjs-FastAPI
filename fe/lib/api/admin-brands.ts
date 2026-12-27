import { adminApi } from "../api";
import {
  brandListPath,
  type AdminBrand,
  type AdminBrandCreatePayload,
  type AdminBrandDeleteResponse,
  type AdminBrandUpdatePayload,
} from "../admin-brand";

export function listAdminBrands(query = "", signal?: AbortSignal): Promise<AdminBrand[]> {
  return adminApi.get<AdminBrand[]>(brandListPath(query), { signal });
}

export function createAdminBrand(payload: AdminBrandCreatePayload): Promise<AdminBrand> {
  return adminApi.post<AdminBrand>("brands", payload);
}

export function updateAdminBrand(
  brandId: number,
  payload: AdminBrandUpdatePayload,
): Promise<AdminBrand> {
  return adminApi.patch<AdminBrand>(`brands/${brandId}`, payload);
}

export function deleteAdminBrand(brandId: number): Promise<AdminBrandDeleteResponse> {
  return adminApi.delete<AdminBrandDeleteResponse>(`brands/${brandId}`);
}
