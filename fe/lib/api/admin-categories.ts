import { adminApi } from "../api";
import {
  categoryListPath,
  type AdminCategory,
  type AdminCategoryCreatePayload,
  type AdminCategoryDeleteResponse,
  type AdminCategoryPage,
  type AdminCategoryUpdatePayload,
} from "../admin-category";

export function listAdminCategories(
  page = 1,
  pageSize = 12,
  query = "",
  signal?: AbortSignal,
): Promise<AdminCategoryPage> {
  return adminApi.get<AdminCategoryPage>(categoryListPath(query, page, pageSize), { signal });
}

export function createAdminCategory(payload: AdminCategoryCreatePayload): Promise<AdminCategory> {
  return adminApi.post<AdminCategory>("categories", payload);
}

export function updateAdminCategory(
  categoryId: number,
  payload: AdminCategoryUpdatePayload,
): Promise<AdminCategory> {
  return adminApi.patch<AdminCategory>(`categories/${categoryId}`, payload);
}

export function deleteAdminCategory(categoryId: number): Promise<AdminCategoryDeleteResponse> {
  return adminApi.delete<AdminCategoryDeleteResponse>(`categories/${categoryId}`);
}
