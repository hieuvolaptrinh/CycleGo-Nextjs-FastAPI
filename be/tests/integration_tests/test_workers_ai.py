from unittest.mock import Mock
from types import SimpleNamespace
from datetime import UTC, datetime, timedelta

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from sqlmodel import SQLModel

from app.clients.workers_ai import CHAT_MODELS, WorkersAI
from app.core.dependencies import get_current_user
from app.core.exceptions_handler import AppError
from app.main import app, container
from app.model.ai import AIEvent, AIState, IndexedChunk
from app.model.rag import Chunk, Document
from app.model.user import User
from app.repository.rag_repository import RagRepository
from app.schema.rag_schema import Source
from app.services.rag_service import PublicEmbeddingCache
from app.services.rag_topics import topic_for
from app.repository.ai_commerce_repository import AICommerceRepository
from app.services.rag_service import RagService
from app.schema.rag_schema import AISettings, CatalogDocument

BASE = "/api/v1"
VECTOR = [1.0] + [0.0] * 1023


@pytest.fixture
def api():
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def foreign_keys(connection, record):
        connection.execute("PRAGMA foreign_keys=ON")

    SQLModel.metadata.create_all(engine, tables=[t.__table__ for t in (Document, Chunk, IndexedChunk, AIState, AIEvent)])
    sessions = sessionmaker(engine)
    with sessions.begin() as session:
        session.add(AIState())
    repo = RagRepository(sessions)
    provider = Mock(spec=WorkersAI)
    provider.embed.side_effect = lambda texts: [VECTOR for _ in texts]
    provider.chat.return_value = "Nội dung thử."
    with (container.rag_repository.override(repo), container.workers_ai.override(provider),
          container.embedding_cache.override(PublicEmbeddingCache()), TestClient(app) as client):
        yield client, provider, repo
    app.dependency_overrides.clear()
    engine.dispose()


def login(role):
    app.dependency_overrides[get_current_user] = lambda: User(id=7, role=role)


def test_models_settings_usage_and_permissions(api):
    client, provider, repo = api
    paths = ["/admin/ai/models", "/admin/ai/settings", "/admin/ai/usage", "/admin/rag/history"]
    for path in paths:
        assert client.get(BASE+path).status_code == 401
    login("customer")
    for path in paths:
        assert client.get(BASE+path).status_code == 403
    login("admin")
    assert client.get(BASE+paths[0]).json()["data"]["models"] == list(CHAT_MODELS)
    assert client.patch(BASE+paths[1], json={"chat_model": "tùy ý"}).status_code == 422
    data = client.patch(BASE+paths[1], json={"mode": "deep", "analysis_model": CHAT_MODELS[0]}).json()["data"]
    assert client.get(BASE+paths[1]).json()["data"] == data
    assert data["mode"] == "deep" and data["analysis_model"] == CHAT_MODELS[0]
    assert client.post(BASE+"/admin/ai/test").json()["data"]["answer"] == provider.chat.return_value
    assert client.get(BASE+paths[2]).json()["data"]["requests"] == 0


def test_admin_write_routes_require_role_before_provider_calls(api):
    client, provider, repo = api
    calls = [
        ("post", "/admin/ai/chat", {"question": "Bảo hành"}),
        ("patch", "/admin/ai/settings", {"mode": "deep"}),
        ("post", "/admin/rag/reindex", None),
        ("post", "/admin/rag/reindex/switch", None),
        ("post", "/admin/rag/reindex/rollback", None),
        ("post", "/admin/rag/search", {"question": "Bảo hành"}),
        ("post", "/admin/rag/playground", {"question": "Bảo hành"}),
        ("put", "/admin/rag/documents/1", {"title": "Thử", "content": "Thử", "source_type": "text"}),
        ("delete", "/admin/rag/documents/1", None),
    ]
    for role, status in ((None, 401), ("customer", 403)):
        if role:
            login(role)
        for method, path, body in calls:
            assert client.request(method, BASE+path, json=body).status_code == status
    provider.embed.assert_not_called()
    provider.chat.assert_not_called()


def test_reuse_by_model_and_input_across_rebuilds(api):
    client, provider, repo = api
    login("admin")
    docs = BASE + "/admin/rag/documents"
    index = BASE + "/admin/rag/reindex"
    payload = dict(title="Hướng dẫn", source_type="json", content='["Khung", "Yên", "Khung"]')
    doc = client.post(docs, json=payload).json()["data"]["id"]
    assert len(provider.embed.call_args.args[0]) == 2
    provider.embed.reset_mock()
    estimate = client.get(index + "/estimate").json()["data"]
    assert estimate == dict(documents=1, chunks=3, reused=3, to_embed=0, estimated_tokens=0)
    with repo.session_factory() as session:
        assert session.get(AIState, 1).candidate is None
    assert client.post(index).json()["data"]["ready"]
    assert client.post(index + "/switch").status_code == 200
    assert client.post(index).json()["data"]["ready"]
    provider.embed.assert_not_called()
    payload["content"] = '["Khung", "Phanh", "Khung"]'
    assert client.put(f"{docs}/{doc}", json=payload).status_code == 200
    provider.embed.assert_called_once_with(['Hướng dẫn\n"Phanh"'])
    assert client.post(index).json()["data"]["ready"]
    provider.embed.assert_called_once()
    payload["title"] = "Tên khác"
    assert client.put(f"{docs}/{doc}", json=payload).status_code == 200
    assert len(provider.embed.call_args.args[0]) == 2


def test_rebuild_resume_switch_and_rollback(api):
    client, provider, repo = api
    login("admin")
    url = BASE+"/admin/rag/documents"
    index = BASE+"/admin/rag/reindex"
    body = {"title": "Bảo hành", "source_type": "text", "content": "Bảo hành khung trong một năm."}
    doc = client.post(url, json=body).json()["data"]["id"]
    second = {**body, "title": "Hướng dẫn"}
    second_id = client.post(url, json=second).json()["data"]["id"]
    assert client.post(index+"?limit=1").json()["data"]["ready"] is False
    assert client.post(index+"/switch").status_code == 409
    # Simulate a vector from a different embedding model. Only this document needs a call.
    with repo.session_factory() as session:
        row = session.scalar(select(IndexedChunk).where(IndexedChunk.document_id != doc))
        row.embedding_model = "another-model"
        session.commit()
    estimate = client.get(index + "/estimate").json()["data"]
    assert estimate["to_embed"] == 1 and estimate["estimated_tokens"] > 0
    provider.embed.side_effect = AppError(429, "AI_LIMIT", "Thử lại sau.")
    assert client.post(index).status_code == 429
    provider.embed.side_effect = lambda texts: [VECTOR for _ in texts]
    assert client.post(index).json()["data"] == {"version": 2, "processed": 1, "ready": True}
    assert client.put(f"{url}/{doc}", json={**body, "content": "Hai năm."}).status_code == 200
    assert client.post(index+"/switch").status_code == 409
    assert client.post(index).json()["data"]["processed"] == 1
    assert client.post(index).json()["data"]["processed"] == 0
    assert client.post(index+"/switch").json()["data"]["active_version"] == 2
    assert client.post(index+"/rollback").status_code == 409
    # Refresh the incompatible document in both the active and previous indexes.
    assert client.put(f"{url}/{second_id}", json=second).status_code == 200
    assert client.post(index+"/rollback").json()["data"]["active_version"] == 1
    assert client.get(f"{url}/{doc}").json()["data"]["content"] == "Hai năm."
    assert client.get(f"{url}/{doc}/chunks").json()["data"][0]["content"] == "Hai năm."
    assert client.delete(f"{url}/{doc}").status_code == 200
    with repo.session_factory() as session:
        assert not session.scalars(select(IndexedChunk).where(IndexedChunk.document_id == doc)).first()


@pytest.mark.parametrize(("question", "topic"), [
    ("Giá xe là bao nhiêu?", "price"), ("Còn hàng không?", "stock"), ("Đơn hàng của tôi", "order"),
    ("Hạng VIP", "vip"), ("Sản phẩm bán chạy", "ranking"), ("Xu hướng doanh thu", "sales"),
    ("Nên nhập hàng nào?", "restock"), ("Bao hanh bao lau?", "policy"),
])
def test_vietnamese_topics(question, topic):
    assert topic_for(question) == topic


def test_scopes_and_public_cache(api, monkeypatch):
    client, provider, repo = api
    public = BASE+"/rag/chat"
    admin = BASE+"/admin/ai/chat"
    login("admin")
    for question, status in (("Đơn hàng của tôi", 401), ("Hạng VIP", 401), ("Doanh thu", 403)):
        assert client.post(public, json={"question": question}).status_code == status
    assert client.post(public, headers={"Authorization": "Bearer sai"}, json={"question": "VIP"}).status_code == 401
    provider.embed.assert_not_called()
    monkeypatch.setattr(repo, "mentioned_variants", Mock(return_value=[]))
    search = Mock(return_value=[Source(document_id=1, title="Bảo hành", chunk_index=0, content="Một năm.", similarity=.6)])
    monkeypatch.setattr(repo, "search", search)
    q = {"question": "Bảo hành bao lâu? Tôi tên Nguyễn Minh, email minh@example.net"}
    q["history"] = [{"question": "Thông tin cũ private-history@example.org", "variant_ids": [42]}]
    for _ in range(2):
        result = client.post(public, json=q).json()["data"]
        assert set(result) == {"answer", "products", "sources"}
    assert provider.embed.call_count == 1
    for mode, chunks, skus in (("economy", 2, 3), ("balanced", 3, 6), ("deep", 6, 12)):
        client.patch(BASE+"/admin/ai/settings", json={"mode": mode})
        result = client.post(admin, json={**q, "model": CHAT_MODELS[1]}).json()["data"]
        assert result["metrics"]["cache_hit"] is False
        assert result["metrics"]["provider_calls"] == 2
        assert search.call_args.args[1:3] == ("policy", chunks)
        assert repo.mentioned_variants.call_args.args[1] == skus
    assert provider.embed.call_count == 4
    assert provider.chat.call_args.args[0] == CHAT_MODELS[1]
    for calls in (provider.chat.call_args_list, provider.embed.call_args_list):
        assert "private-history" not in str(calls)
        assert "example.net" not in str(calls) and "Nguyễn Minh" not in str(calls)
    assert client.get(BASE+"/admin/ai/usage").json()["data"]["requests"] == 5


def test_provider_mock_transport_and_credentials(monkeypatch):
    for key in ("CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID", "CLOUDFARE_API_KEY", "CLOUDFARE_ID"):
        monkeypatch.delenv(key, raising=False)
    transport = Mock(return_value=httpx.Response(200, json={"data": [{"index": 0, "embedding": VECTOR}]}))
    provider = WorkersAI(httpx.MockTransport(transport))
    with pytest.raises(AppError) as missing:
        provider.embed(["xe"])
    assert missing.value.status_code == 503
    monkeypatch.setenv("CLOUDFARE_API_KEY", "gia-lap")
    monkeypatch.setenv("CLOUDFARE_ID", "tai-khoan-thu")
    assert provider.embed(["xe"]) == [VECTOR]
    req = transport.call_args.args[0]
    assert req.url.path.endswith("/tai-khoan-thu/ai/v1/embeddings")
    assert req.headers["Authorization"] == "Bearer gia-lap"
    for data in ([], [[1.0]*768], [[0.0]*1024]):
        transport.return_value = httpx.Response(200, json={"data": [{"index": i, "embedding": v} for i,v in enumerate(data)]})
        with pytest.raises(AppError) as invalid:
            provider.embed(["xe"])
        assert invalid.value.status_code == 502
    transport.return_value = httpx.Response(429)
    with pytest.raises(AppError) as limited:
        provider.chat(CHAT_MODELS[0], "Kiểm tra", "Xe")
    assert limited.value.status_code == 429


def test_direct_answers_never_send_customer_or_business_data_to_provider():
    repo, provider, commerce, vip = Mock(), Mock(), Mock(), Mock()
    repo.settings.return_value = AISettings(chat_model=CHAT_MODELS[0], analysis_model=CHAT_MODELS[1], mode="balanced")
    repo.mentioned_variants.return_value = []
    commerce.my_orders.return_value = [("CG-THU", "PAID", 100000)]
    commerce.sales.return_value = {True: (120000, 2), False: (100000, 1)}
    commerce.top_skus.return_value = [("XE-THU", 30, 2)]
    vip.get_my_tier.return_value = SimpleNamespace(tier=SimpleNamespace(code="VIP"), total_completed_spend_minor=100000)
    service = RagService(repo, provider, commerce, vip, PublicEmbeddingCache())
    assert "CG-THU" in service.chat("Đơn hàng của tôi", user_id=42).answer
    commerce.my_orders.assert_called_once_with(42, 6)
    assert "VIP" in service.chat("Hạng VIP", user_id=42).answer
    vip.get_my_tier.assert_called_once_with(42)
    assert "+20,000" in service.chat("Doanh thu", admin=True).answer
    assert "nhập 12" in service.chat("Cần nhập hàng", admin=True).answer
    assert "XE-THU" in service.chat("Top SKU", admin=True).answer
    assert "SKU" in service.chat("Giá bao nhiêu?").answer
    assert "SKU" in service.chat("Còn hàng không?").answer
    provider.embed.assert_not_called()
    provider.chat.assert_not_called()


def test_commerce_queries_isolate_user_paid_periods_and_restock():
    # Only these minimal local tables are used; no configured application database is opened.
    engine = create_engine("sqlite://")
    now = datetime.now(UTC).replace(tzinfo=None)
    with engine.begin() as connection:
        for sql in (
            "CREATE TABLE orders (id INTEGER, user_id INTEGER, order_code TEXT, status TEXT, payment_status TEXT, total_minor INTEGER, created_at DATETIME)",
            "CREATE TABLE order_items (order_id INTEGER, variant_id INTEGER, quantity INTEGER)",
            "CREATE TABLE products (id INTEGER, is_active BOOLEAN)",
            "CREATE TABLE product_variants (id INTEGER, product_id INTEGER, sku TEXT, is_active BOOLEAN)",
            "CREATE TABLE inventory (variant_id INTEGER, on_hand INTEGER, reserved INTEGER)",
        ):
            connection.exec_driver_sql(sql)
        rows = [
            (1, 7, "A", "COMPLETED", "PAID", 100, now-timedelta(days=1)),
            (2, 8, "B", "PAID", "PAID", 200, now-timedelta(days=40)),
            (3, 8, "C", "CANCELLED", "PAID", 900, now-timedelta(days=1)),
            (4, 8, "D", "PENDING_PAYMENT", "UNPAID", 900, now-timedelta(days=1)),
            (5, 8, "E", "COMPLETED", "PAID", 900, now-timedelta(days=70)),
        ]
        connection.exec_driver_sql("INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?, ?)", rows)
        connection.exec_driver_sql("INSERT INTO products VALUES (1, 1)")
        connection.exec_driver_sql("INSERT INTO product_variants VALUES (1, 1, 'XE', 1)")
        connection.exec_driver_sql("INSERT INTO inventory VALUES (1, 5, 3)")
        connection.exec_driver_sql("INSERT INTO order_items VALUES (?, 1, ?)", [(i, 30 if i == 1 else 900) for i in range(1, 6)])
    repo = AICommerceRepository(sessionmaker(engine))
    assert [row[0] for row in repo.my_orders(7, 3)] == ["A"]
    assert repo.sales() == {True: (100, 1), False: (200, 1)}
    assert repo.top_skus(3, restock=True) == [("XE", 30, 2)]
    with engine.begin() as connection:
        connection.exec_driver_sql("UPDATE inventory SET on_hand=100")
    assert repo.top_skus(3, restock=True) == []
    engine.dispose()


def test_incremental_sync_embeds_only_changed_sources(api, monkeypatch):
    client, provider, repo = api
    login("admin")
    docs = [CatalogDocument(title="Sản phẩm thử", content="Xe đạp khung nhôm")]
    monkeypatch.setattr(repo, "catalog_documents", lambda: docs)
    url = BASE+"/admin/rag/sync"
    assert client.post(url).json()["data"] == {"updated": 1, "unchanged": 0, "removed": 0}
    assert client.post(url).json()["data"] == {"updated": 0, "unchanged": 1, "removed": 0}
    assert provider.embed.call_count == 1
    docs[0].content = "Xe đạp khung carbon"
    assert client.post(url).json()["data"]["updated"] == 1
    docs.clear()
    assert client.post(url).json()["data"]["removed"] == 1


def test_private_documents_rejected_before_embedding(api):
    client, provider, repo = api
    login("admin")
    for content in ("Email: thu@example.net", "Họ tên: Nguyễn Văn Thử", "Điện thoại: 0901234567"):
        response = client.post(BASE+"/admin/rag/documents", json={"title": "Nội bộ", "source_type": "text", "content": content})
        assert response.status_code == 422
    provider.embed.assert_not_called()


def test_provider_chat_success_invalid_model_and_malformed_body(monkeypatch):
    monkeypatch.setenv("CLOUDFLARE_API_TOKEN", "gia-lap")
    monkeypatch.setenv("CLOUDFLARE_ACCOUNT_ID", "tai-khoan-thu")
    handler = Mock(return_value=httpx.Response(200, json={"success": True, "result": {"response": " Sẵn sàng "}}))
    provider = WorkersAI(httpx.MockTransport(handler))
    assert provider.chat(CHAT_MODELS[0], "Tiếng Việt", "Thử") == "Sẵn sàng"
    assert handler.call_args.args[0].url.path.endswith("/ai/run/"+CHAT_MODELS[0])
    with pytest.raises(AppError):
        provider.chat("không-hợp-lệ", "", "")
    assert handler.call_count == 1
    handler.return_value = httpx.Response(200, json={"success": True, "result": {"response": []}})
    with pytest.raises(AppError) as invalid:
        provider.chat(CHAT_MODELS[0], "", "")
    assert invalid.value.status_code == 502


def test_variant_options_preserve_arbitrary_axes_and_legacy_colors():
    from app.repository.rag_repository import variant_options
    legacy = SimpleNamespace(size="M", color="Đỏ")
    assert variant_options(legacy) == {"Size": "M", "Màu sắc": "Đỏ"}
    modern = SimpleNamespace(size=None, color=None, options={"Vật liệu": "Carbon", "Màu sắc": "Xanh"})
    assert variant_options(modern) == modern.options


def test_legacy_invoice_fields_are_parsed_locally():
    from app.services.invoice_fields import extract_invoice_fields
    result = extract_invoice_fields("Cửa hàng: CycleGo\nTổng cộng: 1.200.000 đồng\nThuế: 120.000\nNgày: 31/12/2026")
    assert result.merchant_name == "CycleGo"
    assert result.total_price == 1200000
    assert result.tax == 120000
    assert result.create_date == "2026-12-31"
