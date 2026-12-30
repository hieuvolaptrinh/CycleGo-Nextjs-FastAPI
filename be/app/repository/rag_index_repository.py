import hashlib
import json

from sqlalchemy import delete, func, select

from app.clients.workers_ai import EMBEDDING_MODEL

from app.core.exceptions_handler import ConflictError, NotFoundError
from app.model.ai import AIEvent, AIState, IndexedChunk
from app.model.rag import Chunk, Document
from app.schema.rag_schema import AISettings, CatalogDocument, ChunkInfo, DocumentInfo, IngestRequest, Source


def original(row):
    cls = CatalogDocument if row.source_type == "catalog" else IngestRequest
    return cls(title=row.title, source_type=row.source_type, content=row.content)


def digest(doc):
    payload = json.dumps([doc.title, doc.source_type, doc.content], ensure_ascii=False)
    return hashlib.sha256(payload.encode()).hexdigest()


def state(session, lock=False):
    row = session.get(AIState, 1, with_for_update=lock)
    if row is None:
        raise ConflictError("Cần chạy migration cấu hình AI.")
    return row


def chunk_key(text):
    return hashlib.sha256(text.encode()).hexdigest()


def write_chunks(session, version, doc_id, doc, topic, chunks, vectors):
    fingerprint = digest(doc)
    session.execute(delete(IndexedChunk).where(
        IndexedChunk.version == version, IndexedChunk.document_id == doc_id))
    session.add_all(IndexedChunk(version=version, document_id=doc_id, chunk_index=i, topic=topic,
                                 content=content, source_hash=fingerprint, embedding=vector,
                                 chunk_hash=chunk_key(f"{doc.title}\n{content}"), embedding_model=EMBEDDING_MODEL)
                    for i, (content, vector) in enumerate(zip(chunks, vectors, strict=True)))


class RagIndexRepository:
    def __init__(self, session_factory):
        self.session_factory = session_factory

    def cached_vectors(self, keys, *, estimate=False):
        # One copy per input even when several index versions coexist.
        cached = {}
        keys = list(keys)
        with self.session_factory() as session:
            for offset in range(0, len(keys), 500):
                ids = select(func.max(IndexedChunk.id)).where(
                    IndexedChunk.embedding_model == EMBEDDING_MODEL,
                    IndexedChunk.chunk_hash.in_(keys[offset:offset + 500]),
                ).group_by(IndexedChunk.chunk_hash)
                value = IndexedChunk.id if estimate else IndexedChunk.embedding
                query = select(IndexedChunk.chunk_hash, value).where(IndexedChunk.id.in_(ids))
                for key, vector in session.execute(query):
                    cached[key] = vector
        return cached

    def estimate_documents(self, split):
        with self.session_factory() as session:
            return self.plan(session, state(session).candidate, split)

    def settings(self, patch=None):
        with self.session_factory() as session:
            row = state(session, lock=patch is not None)
            if patch is not None:
                for name, value in patch.model_dump(exclude_none=True).items():
                    setattr(row, name, value)
                session.add(AIEvent(action="settings", topic="configuration"))
                session.flush()
            result = AISettings.model_validate(row, from_attributes=True)
            session.commit()
            return result

    def get_original(self, document_id):
        with self.session_factory() as session:
            row = session.get(Document, document_id)
            if row is None:
                raise NotFoundError("Không tìm thấy tài liệu.")
            return original(row)

    def save(self, request, chunks, vectors, topic, document_id=None):
        with self.session_factory() as session:
            config = state(session, lock=True)
            existing = session.scalar(select(Document).where(Document.title == request.title))
            if existing and existing.source_type != "catalog" and request.source_type == "catalog":
                raise ConflictError("Tên sản phẩm trùng tài liệu thủ công.")
            if isinstance(request, CatalogDocument) and request.catalog_product_id is not None:
                linked = session.scalar(select(Document).where(Document.catalog_product_id == request.catalog_product_id))
                if linked and existing and linked.id != existing.id:
                    raise ConflictError("Tên tài liệu sản phẩm đã được sử dụng.")
                existing = linked or existing
            if document_id is None:
                row = existing or Document(**request.model_dump())
            else:
                row = session.get(Document, document_id)
                if row is None:
                    raise NotFoundError("Không tìm thấy tài liệu.")
                if existing and existing.id != row.id:
                    raise ConflictError("Tên tài liệu đã được sử dụng.")
            if row.source_type == "catalog" and request.source_type != "catalog":
                raise ConflictError("Hãy cập nhật tài liệu sản phẩm qua đồng bộ danh mục.")
            for name, value in request.model_dump().items():
                setattr(row, name, value)
            session.add(row)
            session.flush()
            session.execute(delete(Chunk).where(Chunk.document_id == row.id))
            for version in {config.active, config.previous} - {None}:
                write_chunks(session, version, row.id, request, topic, chunks, vectors)
            result = DocumentInfo(id=row.id, title=row.title, source_type=row.source_type, chunk_count=len(chunks))
            session.add(AIEvent(action="update" if document_id or existing else "create", topic=str(row.id),
                                chunks=len(chunks)))
            session.commit()
            return result

    def documents(self):
        with self.session_factory() as session:
            version = state(session).active
            count = select(func.count(IndexedChunk.id)).where(
                IndexedChunk.version == version, IndexedChunk.document_id == Document.id).scalar_subquery()
            legacy = select(func.count(Chunk.id)).where(Chunk.document_id == Document.id).scalar_subquery()
            query = select(Document.id, Document.title, Document.source_type,
                           func.coalesce(func.nullif(count, 0), legacy).label("chunk_count")).order_by(Document.id.desc())
            return [DocumentInfo(**r) for r in session.execute(query).mappings()]

    def chunks(self, document_id):
        with self.session_factory() as session:
            query = select(IndexedChunk.chunk_index, IndexedChunk.content).where(
                IndexedChunk.document_id == document_id, IndexedChunk.version == state(session).active
            ).order_by(IndexedChunk.chunk_index)
            rows = session.execute(query).mappings().all()
            if not rows:
                rows = session.execute(select(Chunk.chunk_index, Chunk.content).where(
                    Chunk.document_id == document_id).order_by(Chunk.chunk_index)).mappings().all()
            return [ChunkInfo(**r) for r in rows]

    def search(self, vector, topic, limit, query_text):
        with self.session_factory() as session:
            version = state(session).active
            table = IndexedChunk
            distance = table.embedding.cosine_distance(vector)
            query = select(table.document_id, Document.title, table.chunk_index, table.content,
                           (1 - distance).label("similarity")).join(Document).where(
                               table.version == version, table.embedding_model == EMBEDDING_MODEL)
            if topic != "general":
                query = query.where(table.topic.in_([topic, "general"]))
            rows = session.execute(query.order_by(distance, table.id).limit(limit)).mappings().all()
            if version == 0 and len(rows) < limit:
                # The previous provider's vectors are incompatible. Rank its preserved passages lexically.
                score = func.ts_rank_cd(func.to_tsvector("simple", Chunk.content),
                                        func.plainto_tsquery("simple", query_text))
                legacy = select(Chunk.document_id, Document.title, Chunk.chunk_index, Chunk.content,
                                score.label("similarity")).join(Document)
                if topic == "catalog":
                    legacy = legacy.where(Document.source_type == "catalog")
                if topic == "policy":
                    legacy = legacy.where(Document.source_type != "catalog")
                rows.extend(session.execute(legacy.order_by(score.desc(), Chunk.id).limit(limit-len(rows))).mappings())
            return [Source(**r) for r in rows]

    def begin_rebuild(self):
        with self.session_factory() as session:
            row = state(session, lock=True)
            if row.candidate is None:
                row.sequence += 1
                row.candidate = row.sequence
            version = row.candidate
            session.commit()
            return version

    def plan(self, session, version, split, limit=None):
        counts = {(id_, h): n for id_, h, n in session.execute(
            select(IndexedChunk.document_id, IndexedChunk.source_hash, func.count()).where(
                IndexedChunk.version == version, IndexedChunk.embedding_model == EMBEDDING_MODEL
            ).group_by(IndexedChunk.document_id, IndexedChunk.source_hash))}
        pending = []
        for row in session.scalars(select(Document).order_by(Document.id)).yield_per(100):
            doc = original(row)
            if counts.get((row.id, digest(doc))) != len(split(doc)):
                pending.append((row.id, doc))
                if limit and len(pending) == limit:
                    break
        return pending

    def pending(self, version, split, limit):
        with self.session_factory() as session:
            return self.plan(session, version, split, limit)

    def checkpoint(self, version, document_id, doc, chunks, vectors, topic):
        with self.session_factory() as session:
            config = state(session, lock=True)
            row = session.get(Document, document_id)
            if config.candidate != version or row is None or digest(row) != digest(doc):
                raise ConflictError("Nguồn hoặc phiên bản đã thay đổi. Hãy tiếp tục xây chỉ mục.")
            write_chunks(session, version, row.id, doc, topic, chunks, vectors)
            session.commit()

    def switch(self, split, rollback=False):
        with self.session_factory() as session:
            row = state(session, lock=True)
            target = row.previous if rollback else row.candidate
            if target is None:
                raise ConflictError("Chưa có phiên bản phù hợp.")
            if target and self.plan(session, target, split, 1):
                raise ConflictError("Chỉ mục chưa đủ các đoạn của tài liệu hiện tại.")
            row.previous, row.active = row.active, target
            if not rollback:
                row.candidate = None
            session.add(AIEvent(action="rollback" if rollback else "switch", topic=str(target)))
            session.commit()
            return {"active_version": target}

    def event(self, action, topic, **metrics):
        with self.session_factory() as session:
            session.add(AIEvent(action=action, topic=topic, **metrics))
            session.commit()

    def history(self):
        with self.session_factory() as session:
            return [row.model_dump() for row in session.scalars(
                select(AIEvent).order_by(AIEvent.id.desc()).limit(100))]

    def usage(self):
        with self.session_factory() as session:
            row = session.execute(select(func.count(AIEvent.id).label("requests"),
                func.coalesce(func.sum(AIEvent.provider_calls), 0).label("provider_calls"),
                func.coalesce(func.sum(AIEvent.elapsed_ms), 0).label("elapsed_ms")).where(
                    AIEvent.action == "chat")).mappings().one()
            daily = session.execute(select(
                func.date(AIEvent.created_at).label("date"), func.count(AIEvent.id).label("requests")
            ).where(AIEvent.action == "chat").group_by(func.date(AIEvent.created_at))
              .order_by(func.date(AIEvent.created_at).desc()).limit(30)).mappings().all()
            return {**dict(row), "total_requests": row["requests"],
                    "daily": [dict(item) for item in reversed(daily)]}
