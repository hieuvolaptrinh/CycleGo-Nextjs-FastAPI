import test from "node:test";
import assert from "node:assert/strict";
import { chatHistory } from "./chat-history.ts";

test("keep clarification turns, skip errors and exclude answers and model metadata", () => {
  const turns = [
    { question: "Xe gravel dưới 20 triệu?", result: { products: [], answer: "Cỡ nào?" } },
    { question: "failed" },
    { question: "Size M", result: { products: [{ variant_id: 7, sku: "CG-D27-07" }] } },
  ];
  assert.deepEqual(chatHistory(turns), [
    { question: turns[0].question, variant_ids: [] },
    { question: "Size M", variant_ids: [7] },
  ]);
  assert.deepEqual(chatHistory([]), []);
});

test("send the last six completed turns in order", () => {
  const turns = Array.from("12345678", question => ({ question, result: { products: [] } }));
  assert.equal(chatHistory([...turns, { question: "pending" }]).map(t => t.question).join(""), "345678");
});
