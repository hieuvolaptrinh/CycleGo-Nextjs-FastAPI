from datetime import datetime

from pgvector.sqlalchemy import VECTOR
from sqlalchemy import DateTime, UniqueConstraint, func
from sqlmodel import Field, SQLModel


class IndexedChunk(SQLModel, table=True):
    __tablename__ = "rag_bge_chunks"
    __table_args__ = (UniqueConstraint("version", "document_id", "chunk_index"),)

    id: int | None = Field(default=None, primary_key=True)
    version: int
    document_id: int = Field(foreign_key="rag_documents.id", ondelete="CASCADE")
    chunk_index: int
    content: str
    topic: str
    source_hash: str
    chunk_hash: str = Field(max_length=64, index=True)
    embedding_model: str
    embedding: list[float] = Field(sa_type=VECTOR(1024))


class AIState(SQLModel, table=True):
    __tablename__ = "rag_state"

    id: int = Field(default=1, primary_key=True)
    active: int = 1
    previous: int | None = None
    candidate: int | None = None
    sequence: int = 1
    mode: str = "balanced"
    chat_model: str = "@cf/mistralai/mistral-small-3.1-24b-instruct"
    analysis_model: str = "@cf/meta/llama-3.3-70b-instruct-fp8-fast"


class AIEvent(SQLModel, table=True):
    __tablename__ = "rag_events"

    id: int | None = Field(default=None, primary_key=True)
    action: str
    topic: str
    chunks: int = 0
    skus: int = 0
    provider_calls: int = 0
    cache_hit: bool = False
    elapsed_ms: int = 0
    created_at: datetime | None = Field(
        default=None, sa_type=DateTime(timezone=True), nullable=False,
        sa_column_kwargs={"server_default": func.now()},
    )
