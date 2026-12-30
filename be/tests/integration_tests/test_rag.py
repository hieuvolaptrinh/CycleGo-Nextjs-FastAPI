import json
from app.model.ai import AIState
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlmodel import SQLModel

from app.core.config import configs
from app.core.dependencies import get_current_user
from app.main import app, container
from app.model.category import Category
from app.model.inventory import Inventory
from app.model.product import Product
from app.model.product_variant import ProductVariant
from app.model.user import User
from app.services import rag_service as service
from app.repository.rag_repository import RagRepository
from app.schema.rag_schema import ChatProduct, IngestRequest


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
        SQLModel.metadata.create_all(connection, checkfirst=False)
        sessions = sessionmaker(bind=connection, join_transaction_mode="create_savepoint")
        with sessions.begin() as session:
            session.add(AIState())
        with container.rag_repository.override(RagRepository(sessions)), TestClient(app) as client:
            client.sessions = sessions
            yield client
            app.dependency_overrides.clear()
        # Closing the outer transaction rolls back the isolated schema and data.


def sign_in(role):
    app.dependency_overrides[get_current_user] = lambda: User(id=1, email="a@b.vn", role=role)


def test_recommended_picks_cited_sku_and_whole_names():
    def variant(id, name, sku, slug):
        return ChatProduct(variant_id=id, name=name, slug=slug, sku=sku, size=None, color=None,
                           unit_price_minor=1, available_quantity=1, image_url=None)
    variants = [variant(1, "Trail X1", "X1-M", "x1"), variant(2, "Trail X1", "X1-L", "x1"),
                variant(3, "Trail X10", "X10", "x10"), variant(4, "Mũ Trail", "HELMET", "mu")]
    picked = service.recommended("Nên mua mũ trail kèm Trail X1 (SKU: X1-L).", variants)
    assert [item.variant_id for item in picked] == [4, 2]
    assert service.recommended("Mình chưa có thông tin.", variants) == []


def test_document_management_requires_admin(rag_client):
    url = "/api/v1/admin/rag/documents"
    body = {"title": "Xe", "source_type": "text", "content": "x"}
    def statuses():
        return {rag_client.get(url).status_code, rag_client.post(url, json=body).status_code,
                rag_client.get(url + "/1/chunks").status_code, rag_client.delete(url + "/1").status_code,
                rag_client.post("/api/v1/admin/rag/sync").status_code}
    assert statuses() == {401}
    sign_in("customer")
    assert statuses() == {403}


def test_rag_http(rag_client, monkeypatch):
    client = rag_client
    api = MagicMock()
    vector = [1.0] + [0.0] * 1023
    api.embed.side_effect = lambda texts: [vector for _ in texts]
    api.chat.return_value = "Trail X1 [1]"
    monkeypatch.setattr(service.WorkersAI, "embed", api.embed)
    monkeypatch.setattr(service.WorkersAI, "chat", api.chat)
    base = "/api/v1/admin/rag/documents"
    ask = "/api/v1/rag/chat"
    assert client.post(ask, json={"question": "Có xe gì?"}).json()["data"]["products"] == []
    sign_in("admin")
    payload = {"title": "Xe", "source_type": "json", "content": "{"}
    assert client.post(base, json=payload).status_code == 422
    assert client.post(ask, json={"question": " "}).status_code == 422
    assert client.get(base + "/123/chunks").status_code == 404
    payload["content"] = '[{"name":"Trail X1"},{"name":"City"}]'
    response = client.post(base, json=payload)
    assert response.status_code == 201
    document = response.json()["data"]
    assert document["chunk_count"] == 2
    chunks = client.get(f"{base}/{document['id']}/chunks").json()["data"]
    assert [chunk["chunk_index"] for chunk in chunks] == [0, 1]
    assert "embedding" not in chunks[0]
    payload.update(title="FAQ", source_type="text", content="Bảo hành một năm.")
    assert client.post(base, json=payload).status_code == 201
    assert client.post(base, json=payload).status_code == 201  # same title replaces the old copy
    assert len(client.get(base).json()["data"]) == 2
    with client.sessions() as session:
        category = Category(name="Xe", slug="xe")
        session.add(category)
        session.flush()
        for name, active in (("Trail X1", True), ("City", False)):
            product = Product(category_id=category.id, name=name, slug=name.lower().replace(" ", "-"),
                              product_type="bicycle", is_active=active)
            session.add(product)
            session.flush()
            variant = ProductVariant(product_id=product.id, sku=name.upper(), unit_price_minor=4_500_000)
            session.add(variant)
            session.flush()
            if active:
                product_id = product.id
            session.add(Inventory(variant_id=variant.id, on_hand=3, reserved=1))
        session.commit()
    result = client.post(ask, json={"question": "Có xe gì?"}).json()["data"]
    assert result["answer"] == "Trail X1 [1]"
    assert {source["title"] for source in result["sources"]} == {"Xe", "FAQ"}
    (product,) = result["products"]
    assert (product["slug"], product["unit_price_minor"], product["available_quantity"]) == ("trail-x1", 4_500_000, 2)
    prompt = json.loads(api.chat.call_args.args[-1])
    assert [item["name"] for item in prompt["catalog"]] == ["Trail X1"]  # hidden products stay out
    def sync():
        return client.post("/api/v1/admin/rag/sync").json()["data"]
    assert sync() == {"updated": 1, "unchanged": 0, "removed": 0}
    calls = api.embed.call_count
    assert sync() == {"updated": 0, "unchanged": 1, "removed": 0}
    assert api.embed.call_count == calls  # sản phẩm giữ nguyên không cần tạo lại vector
    synced = client.get(base).json()["data"][0]
    assert synced["source_type"] == "catalog" and "Trail X1" in synced["title"]
    with client.sessions() as session:
        session.get(Product, product_id).is_active = False
        session.commit()
    assert sync() == {"updated": 0, "unchanged": 0, "removed": 1}
    assert {item["title"] for item in client.get(base).json()["data"]} == {"Xe", "FAQ"}
    from app.core.exceptions_handler import AppError
    api.embed.side_effect = AppError(502, "AI_VECTOR", "Vector không hợp lệ.")
    calls = api.embed.call_count
    assert client.post(base, json=payload).status_code == 201
    assert api.embed.call_count == calls
    assert client.post(base, json={**payload, "content": "Bảo hành hai năm."}).status_code == 502
    assert api.embed.call_count == calls + 1
    assert len(client.get(base).json()["data"]) == 2
    assert client.delete(f"{base}/{document['id']}").status_code == 200
    assert client.delete(f"{base}/{document['id']}").status_code == 404
    assert client.get(f"{base}/{document['id']}/chunks").status_code == 404
    assert [item["title"] for item in client.get(base).json()["data"]] == ["FAQ"]
