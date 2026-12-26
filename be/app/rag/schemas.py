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


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)

    model_config = {"str_strip_whitespace": True}


class ChatProduct(BaseModel):
    variant_id: int
    name: str
    slug: str
    sku: str
    size: str | None
    color: str | None
    unit_price_minor: int
    available_quantity: int
    image_url: str | None


class ChatResponse(BaseModel):
    answer: str
    sources: list[Source]
    products: list[ChatProduct] = []
