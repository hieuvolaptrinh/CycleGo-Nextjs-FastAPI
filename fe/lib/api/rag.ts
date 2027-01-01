import { adminApi, apiRequest } from "../api"

export type RagSourceType = "text" | "json"
export type RagDocument = { id: number; title: string; source_type: RagSourceType | "catalog"; chunk_count: number }
export type RagOriginalDocument = { title: string; source_type: RagSourceType | "catalog"; content: string }
export type RagChunk = { chunk_index: number; content: string }
export type ChatProduct = {
  variant_id: number
  name: string
  slug: string
  sku: string
  size: string | null
  color: string | null
  options?: Record<string, string> | null
  color_hex?: string | null
  unit_price_minor: number
  final_price_minor: number
  discount_minor: number
  available_quantity: number
  image_url: string | null
}
export type ChatAnswer = {
  answer: string
  sources: (RagChunk & { document_id: number; title: string; similarity: number })[]
  products: ChatProduct[]
}

type ChatTurn = { question: string; result?: ChatAnswer }

export const askChatbot = (question: string, previous: ChatTurn[] = []) => {
  const history = previous.filter(turn => turn.result).slice(-6).map(turn => ({
    question: turn.question,
    variant_ids: turn.result!.products.map(product => product.variant_id),
  }))
  return apiRequest<ChatAnswer>("/rag/chat", { method: "POST", body: JSON.stringify({ question, history }) })
}

export const listRagDocuments = () => adminApi.get<RagDocument[]>("/rag/documents")
export const getRagDocumentOriginal = (id: number) =>
  adminApi.get<RagOriginalDocument>(`/rag/documents/${id}`)
export const listRagChunks = (id: number) => adminApi.get<RagChunk[]>(`/rag/documents/${id}/chunks`)
export const createRagDocument = (body: { title: string; source_type: RagSourceType; content: string }) =>
  adminApi.post<RagDocument>("/rag/documents", body)
export const updateRagDocument = (
  id: number,
  body: { title: string; source_type: RagSourceType; content: string },
) => adminApi.put<RagDocument>(`/rag/documents/${id}`, body)
export const syncRagCatalog = () =>
  adminApi.post<{ updated: number; unchanged: number; removed: number }>("/rag/sync")
export const deleteRagDocument = (id: number) => adminApi.delete<unknown>(`/rag/documents/${id}`)
