from datetime import datetime

from pgvector.sqlalchemy import VECTOR
from sqlalchemy import DateTime, UniqueConstraint, func
from sqlmodel import Field, SQLModel

DIMENSIONS = 768


class Document(SQLModel, table=True):
    __tablename__ = "rag_documents"

    id: int | None = Field(default=None, primary_key=True)
    title: str
    catalog_product_id: int | None = Field(default=None, unique=True)
    source_type: str
    content: str
    created_at: datetime = Field(
        sa_type=DateTime(timezone=True), sa_column_kwargs={"server_default": func.now()}
    )


class Chunk(SQLModel, table=True):
    __tablename__ = "rag_chunks"
    __table_args__ = (UniqueConstraint("document_id", "chunk_index"),)

    id: int | None = Field(default=None, primary_key=True)
    document_id: int = Field(foreign_key="rag_documents.id", ondelete="CASCADE")
    chunk_index: int
    content: str
    embedding: list[float] = Field(sa_type=VECTOR(DIMENSIONS))
    created_at: datetime = Field(
        sa_type=DateTime(timezone=True), sa_column_kwargs={"server_default": func.now()}
    )
