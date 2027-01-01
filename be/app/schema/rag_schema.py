from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

SourceType = Literal["text", "json"]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class IngestRequest(BaseModel):
    title: Title
    source_type: SourceType
    content: str = Field(min_length=1, max_length=100_000)


class CatalogDocument(BaseModel):
    """A product written by the catalog sync, never by the ingest form."""

    title: str
    catalog_product_id: int | None = None
    source_type: Literal["catalog"] = "catalog"
    content: str


class SyncResult(BaseModel):
    updated: int
    unchanged: int
    removed: int


class DocumentInfo(BaseModel):
    id: int
    title: str
    source_type: SourceType | Literal["catalog"]
    chunk_count: int


class ChunkInfo(BaseModel):
    chunk_index: int
    content: str


class Source(ChunkInfo):
    document_id: int
    title: str
    similarity: float


ChatModel = Literal["@cf/mistralai/mistral-small-3.1-24b-instruct", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"]
Mode = Literal["economy", "balanced", "deep"]


class AISettings(BaseModel):
    chat_model: ChatModel
    analysis_model: ChatModel
    mode: Mode


class SettingsPatch(BaseModel):
    chat_model: ChatModel | None = None
    analysis_model: ChatModel | None = None
    mode: Mode | None = None

    model_config = {"extra": "forbid"}


class ChatTurn(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    variant_ids: list[Annotated[int, Field(strict=True, gt=0, le=2147483647)]] = Field(default_factory=list, max_length=12)

    model_config = {"str_strip_whitespace": True, "extra": "forbid"}


class ChatRequest(BaseModel):
    history: list[ChatTurn] = Field(default_factory=list, max_length=6)
    question: str = Field(min_length=1, max_length=2000)

    model_config = {"str_strip_whitespace": True}


class AdminChatRequest(ChatRequest):
    model: ChatModel | None = None


class ChatProduct(BaseModel):
    variant_id: int
    name: str
    slug: str
    sku: str
    size: str | None
    color: str | None
    options: dict[str, str] = Field(default_factory=dict)
    color_hex: str | None = None
    unit_price_minor: int
    final_price_minor: int
    discount_minor: int
    available_quantity: int
    image_url: str | None


class PublicChatResponse(BaseModel):
    answer: str
    sources: list[Source]
    products: list[ChatProduct] = Field(default_factory=list)


class ChatResponse(PublicChatResponse):
    metrics: dict | None = None
