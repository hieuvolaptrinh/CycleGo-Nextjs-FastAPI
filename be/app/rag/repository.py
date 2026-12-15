from collections.abc import Callable
from contextlib import AbstractContextManager

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .model import Chunk, Document
from .schemas import ChunkInfo, DocumentInfo, IngestRequest, Source


class RagRepository:
    def __init__(self, session_factory: Callable[[], AbstractContextManager[Session]]):
        self.session_factory = session_factory

    def save(self, request: IngestRequest, chunks: list[str], vectors: list[list[float]]) -> DocumentInfo:
        with self.session_factory() as session:
            document = Document(**request.model_dump())
            session.add(document)
            session.flush()
            for index, (content, vector) in enumerate(zip(chunks, vectors, strict=True)):
                session.add(Chunk(
                    document_id=document.id, chunk_index=index, content=content, embedding=vector
                ))
            result = DocumentInfo(
                id=document.id, title=document.title, source_type=document.source_type,
                chunk_count=len(chunks),
            )
            session.commit()
            return result

    def documents(self) -> list[DocumentInfo]:
        query = (
            select(Document.id, Document.title, Document.source_type, func.count(Chunk.id).label("chunk_count"))
            .join(Chunk, Chunk.document_id == Document.id)
            .group_by(Document.id)
            .order_by(Document.id.desc())
        )
        with self.session_factory() as session:
            return [DocumentInfo(**row) for row in session.execute(query).mappings()]

    def chunks(self, document_id: int) -> list[ChunkInfo]:
        query = (
            select(Chunk.chunk_index, Chunk.content)
            .where(Chunk.document_id == document_id)
            .order_by(Chunk.chunk_index)
        )
        with self.session_factory() as session:
            return [ChunkInfo(**row) for row in session.execute(query).mappings()]

    def search(self, vector: list[float]) -> list[Source]:
        distance = Chunk.embedding.cosine_distance(vector)
        query = (
            select(Chunk.document_id, Document.title, Chunk.chunk_index, Chunk.content,
                   (1 - distance).label("similarity"))
            .join(Document, Document.id == Chunk.document_id)
            .order_by(distance, Chunk.id)
            .limit(5)
        )
        with self.session_factory() as session:
            return [Source(**row) for row in session.execute(query).mappings()]
