import { adminApi } from "../api";
import type {
  AdminAiChatResponse,
  AdminAiModelsResponse,
  AdminAiSettings,
} from "../admin-ai";

export const askAdminAiChat = (question: string, model?: string) =>
  adminApi.post<AdminAiChatResponse>("ai/chat", {
    question,
    ...(model ? { model } : {}),
  });

export const listAdminAiModels = () => adminApi.get<AdminAiModelsResponse>("ai/models");

export const getAdminAiSettings = () => adminApi.get<AdminAiSettings>("ai/settings");

export const updateAdminAiSettings = (body: AdminAiSettings) =>
  adminApi.patch<AdminAiSettings>("ai/settings", body);

export const getAdminAiUsage = () => adminApi.get<unknown>("ai/usage");
