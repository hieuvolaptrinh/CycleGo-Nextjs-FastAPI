from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

SourceType = Literal["text", "json"]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class IngestRequest(BaseModel):
    title: Title
    source_type: SourceType
    content: str = Field(min_length=1, max_length=100_000)


class DocumentInfo(BaseModel):
    id: int
    title: str
    source_type: SourceType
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


class ChatResponse(BaseModel):
    answer: str
    sources: list[Source]
