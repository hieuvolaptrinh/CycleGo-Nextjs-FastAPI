import math
import os

import httpx

from app.core.exceptions_handler import AppError, ValidationError

EMBEDDING_MODEL = "@cf/baai/bge-m3"
CHAT_MODELS = (
    "@cf/mistralai/mistral-small-3.1-24b-instruct",
    "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
)
DIMENSIONS = 1024


class WorkersAI:
    def __init__(self, transport=None):
        self.transport = transport

    def _run(self, path, payload):
        token = os.getenv("CLOUDFLARE_API_TOKEN") or os.getenv("CLOUDFARE_API_KEY")
        account = os.getenv("CLOUDFLARE_ACCOUNT_ID") or os.getenv("CLOUDFARE_ID")
        if not token or not account:
            raise AppError(503, "AI_CONFIG", "Thiếu cấu hình Cloudflare Workers AI.")
        url = f"https://api.cloudflare.com/client/v4/accounts/{account}/ai/{path}"
        try:
            with httpx.Client(transport=self.transport, timeout=30) as client:
                response = client.post(url, headers={"Authorization": f"Bearer {token}"}, json=payload)
            if response.status_code == 429:
                raise AppError(429, "AI_LIMIT", "Đã đạt giới hạn AI. Vui lòng thử lại sau.")
            response.raise_for_status()
            body = response.json()
            if path == "v1/embeddings" and isinstance(body, dict):
                return body
            if body["success"] and isinstance(body["result"], dict):
                return body["result"]
        except (httpx.HTTPError, ValueError, KeyError, TypeError):
            pass
        raise AppError(502, "AI_PROVIDER", "Dịch vụ AI chưa xử lý được yêu cầu.")

    def embed(self, texts: list[str]) -> list[list[float]]:
        data = self._run("v1/embeddings", {"model": EMBEDDING_MODEL, "input": texts}).get("data")
        if not isinstance(data, list) or len(data) != len(texts):
            raise AppError(502, "AI_VECTOR", "Số vector trả về không hợp lệ.")
        try:
            rows = sorted(data, key=lambda row: row["index"])
            if [row["index"] for row in rows] != list(range(len(texts))):
                raise ValueError
            vectors = [row["embedding"] for row in rows]
        except (KeyError, TypeError, ValueError):
            raise AppError(502, "AI_VECTOR", "Vị trí vector trả về không hợp lệ.") from None
        for vector in vectors:
            if not isinstance(vector, list) or len(vector) != DIMENSIONS or not any(vector) or not all(
                type(x) in (int, float) and math.isfinite(x) for x in vector
            ):
                raise AppError(502, "AI_VECTOR", "Vector trả về không hợp lệ.")
        return vectors

    def chat(self, model: str, system: str, prompt: str) -> str:
        if model not in CHAT_MODELS:
            raise ValidationError("Mô hình chưa được hỗ trợ.")
        result = self._run(f"run/{model}", {"messages": [
            {"role": "system", "content": system}, {"role": "user", "content": prompt},
        ]})
        answer = result.get("response")
        if not isinstance(answer, str) or not answer.strip():
            raise AppError(502, "AI_ANSWER", "Dịch vụ AI chưa trả lời.")
        return answer.strip()
