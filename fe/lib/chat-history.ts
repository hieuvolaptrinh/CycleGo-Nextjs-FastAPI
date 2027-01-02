type Answer = { products: { variant_id: number }[] };

export type ChatHistory = { question: string; variant_ids: number[] }[];

// Keep only successful turns. The API accepts six questions and no answer text.
export function chatHistory(turns: { question: string; result?: Answer }[]): ChatHistory {
  return turns.flatMap(({ question, result }) =>
    result ? [{ question, variant_ids: result.products.map(p => p.variant_id) }] : []
  ).slice(-6);
}
