import { adminApi } from "../api";
import type { ChatHistory } from "../chat-history";
import type {
  AdminAiChatResponse,
  AdminAiEvent,
  AdminAiModelsResponse,
  AdminAiProviderTestResponse,
  AdminAiSettings,
  AdminAiSettingsPatch,
  RagReindexResult,
  RagSearchResult,
  RagSwitchResult,
} from "../admin-ai";

export const askAdminAiChat = (question: string, model?: string, history: ChatHistory = []) =>
  adminApi.post<AdminAiChatResponse>("ai/chat", {
    question,
    history,
    ...(model ? { model } : {}),
  });

export const askRagPlayground = (question: string, model?: string) =>
  adminApi.post<AdminAiChatResponse>("rag/playground", {
    question,
    ...(model ? { model } : {}),
  });

export const searchRagVector = (question: string) =>
  adminApi.post<RagSearchResult>("rag/search", { question });

export const listAdminAiModels = () => adminApi.get<AdminAiModelsResponse>("ai/models");

export const getAdminAiSettings = () => adminApi.get<AdminAiSettings>("ai/settings");

export const updateAdminAiSettings = (body: AdminAiSettingsPatch) =>
  adminApi.patch<AdminAiSettings>("ai/settings", body);

export const testAdminAiProvider = () => adminApi.post<AdminAiProviderTestResponse>("ai/test");

export const getAdminAiUsage = () =>
  adminApi.get<{ requests: number; provider_calls: number; elapsed_ms: number }>("ai/usage");

export const getAdminRagHistory = () => adminApi.get<AdminAiEvent[]>("rag/history");

export type ReindexEstimate = {
  documents: number;
  chunks: number;
  reused: number;
  to_embed: number;
  estimated_tokens: number;
};

export const estimateRagReindex = () =>
  adminApi.get<ReindexEstimate>("rag/reindex/estimate");

export const reindexRagBatch = (limit = 10) =>
  adminApi.post<RagReindexResult>(`rag/reindex?limit=${Math.min(100, Math.max(1, limit))}`);

export const switchRagIndex = () => adminApi.post<RagSwitchResult>("rag/reindex/switch");

export const rollbackRagIndex = () => adminApi.post<RagSwitchResult>("rag/reindex/rollback");
