import { adminApi } from "../api";
import type {
  AdminCategory,
  AdminCategoryCreatePayload,
  AdminCategoryDeleteResponse,
  AdminCategoryPage,
  AdminCategoryUpdatePayload,
} from "../admin-category";

export function listAdminCategories(page = 1, pageSize = 12): Promise<AdminCategoryPage> {
  return adminApi.get<AdminCategoryPage>(`categories?page=${page}&page_size=${pageSize}`);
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
