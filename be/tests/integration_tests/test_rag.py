import json
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import configs
from app.main import app, container
from app.rag import service
from app.rag.model import Chunk, Document
from app.rag.repository import RagRepository
from app.rag.schemas import IngestRequest


def test_split_text_and_json():
    body = "x" * 1500 + "y" * 100
    request = IngestRequest(title="Xe", source_type="text", content=body)
    assert service.split_content(request) == [body[:1500], body[1350:]]
    request.content = json.dumps([{"xe": "Địa hình"}, {"xe": "Đường phố"}])
    request.source_type = "json"
    assert list(map(json.loads, service.split_content(request))) == json.loads(request.content)


@pytest.fixture
def rag_client():
    if "test" not in configs.DB_NAME:
        pytest.skip("Set DB_NAME to a dedicated test database")
    engine = create_engine(configs.DATABASE_URI)
    with engine.connect() as connection:
        connection.exec_driver_sql("CREATE EXTENSION IF NOT EXISTS vector")
        connection.exec_driver_sql("CREATE SCHEMA rag_test")
        connection.exec_driver_sql("SET LOCAL search_path TO rag_test, public")
        Document.__table__.create(connection)
        Chunk.__table__.create(connection)
        sessions = sessionmaker(bind=connection, join_transaction_mode="create_savepoint")
        with container.rag_repository.override(RagRepository(sessions)), TestClient(app) as client:
            yield client
        # Closing the outer transaction rolls back the isolated schema and data.


def test_rag_http(rag_client, monkeypatch):
    client = rag_client
    models = MagicMock()
    monkeypatch.setattr(service, "gemini", lambda: models)
    api = models.__enter__.return_value
    vector = [1.0] + [0.0] * 767
    api.embed_content.return_value = SimpleNamespace(embeddings=[SimpleNamespace(values=vector)])
    api.generate_content.return_value.text = "Trail X1 [1]"
    base = "/api/v1/rag"
    payload = {"title": "Xe", "source_type": "json", "content": "{"}
    assert client.post(base + "/ingest", json=payload).status_code == 422
    assert client.post(base + "/chat", json={"question": " "}).status_code == 422
    assert client.get(base + "/documents/123/chunks").status_code == 404
    payload["content"] = '[{"name":"Trail X1"},{"name":"City"}]'
    response = client.post(base + "/ingest", json=payload)
    assert response.status_code == 201
    document = response.json()["data"]
    assert document["chunk_count"] == 2
    chunks = client.get(f"{base}/documents/{document['id']}/chunks").json()["data"]
    assert [chunk["chunk_index"] for chunk in chunks] == [0, 1]
    assert "embedding" not in chunks[0]
    payload.update(title="FAQ", source_type="text", content="Bảo hành một năm.")
    assert client.post(base + "/ingest", json=payload).status_code == 201
    result = client.post(base + "/chat", json={"question": "Có xe gì?"}).json()["data"]
    assert result["answer"] == "Trail X1 [1]"
    assert {source["title"] for source in result["sources"]} == {"Xe", "FAQ"}
    api.embed_content.return_value.embeddings = []
    assert client.post(base + "/ingest", json=payload).status_code == 502
    assert len(client.get(base + "/documents").json()["data"]) == 2
