from datetime import datetime, timedelta, timezone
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
from app.model.bicycle_specs import BicycleSpecs
from app.model.inventory import Inventory
from app.model.product import Product
from app.model.product_variant import ProductVariant
from app.model.promotion import Promotion
from app.model.promotion_product import PromotionProduct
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
                           unit_price_minor=1, final_price_minor=1, discount_minor=0, available_quantity=1, image_url=None)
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


def test_chat_catalog_live_sale_and_short_names(rag_client):
    now = datetime.now(timezone.utc)
    with rag_client.sessions.begin() as session:
        category = Category(name="Xe", slug="xe")
        sale = Promotion(name="Sale", kind="sale", discount_type="percent", discount_value=1000,
                         starts_at=now - timedelta(days=1), ends_at=now + timedelta(days=1))
        session.add_all([category, sale])
        session.flush()
        sale_id = sale.id
        for code, name, slug, price in [
            ("01", "Xe địa hình Velnori Đỉnh Mây 29", "velnori-dinh-may-29", 13_990_000),
            ("10", "Xe đạp thành phố Nimora Bến Bạc", "nimora-ben-bac", 7_490_000),
            ("17", "Aeruvo Mũ bảo hiểm Airflow", "aeruvo-airflow", 890_000),
        ]:
            product = Product(category_id=category.id, name=name, slug=slug,
                              product_type="accessory" if code == "17" else "bicycle")
            session.add(product)
            session.flush()
            if code == "01":
                session.add(PromotionProduct(product_id=product.id, promotion_id=sale.id, min_quantity=1))
            for size in (["M", "L"] if code == "01" else ["M"]):
                sku = "CG-D27-" + code + ("-L" if size == "L" else "")
                variant = ProductVariant(product_id=product.id, sku=sku, size=size, unit_price_minor=price)
                session.add(variant)
                session.flush()
                session.add(Inventory(variant_id=variant.id, on_hand=12, reserved=1))

    def ask(question):
        response = rag_client.post("/api/v1/rag/chat", json={"question": question})
        assert response.status_code == 200
        return response.json()["data"]

    question = "Giá và tồn kho CG-D27-01"
    result = ask(question)
    card, = result["products"]
    assert card["unit_price_minor"] == 13_990_000
    assert card["final_price_minor"] == 12_591_000
    assert card["discount_minor"] == 1_399_000
    assert card["available_quantity"] == 11
    assert "12.591.000 ₫ (giá gốc 13.990.000 ₫)" in result["answer"]
    assert "còn 11" in result["answer"]
    assert [p["sku"] for p in ask("Giá CG-D27-01-L")["products"]] == ["CG-D27-01-L"]

    first = ask("Mình muốn mua xe địa hình cỡ M dưới 15 triệu. Velnori Đỉnh Mây 29 còn không? "
                "Gợi ý thêm mũ Aeruvo Airflow cỡ M. Cho mình mã SKU, giá và tồn kho cả hai.")
    second = ask("Nếu Velnori Đỉnh Mây 29 hết hàng, gợi ý xe khác cỡ M dưới 15 triệu để đi trong phố. "
                 "Nimora Bến Bạc có phù hợp không? Cho mình mã SKU, giá và tồn kho.")
    assert "gợi ý Xe đạp thành phố Nimora Bến Bạc" in second["answer"]
    for reply, other in [(first, "CG-D27-17"), (second, "CG-D27-10")]:
        assert {p["sku"] for p in reply["products"]} == {"CG-D27-01", other}
        assert all(p["sku"] in reply["answer"] for p in reply["products"])

    filtered = "Gia Velnori Dinh May 29 co M duoi 13 trieu"
    assert ask(filtered)["products"] == [card]
    for amount in ("13 triệu", "13.000.000 đồng", "13000000 VND", "13 000 000 ₫", "13tr", "12,6 triệu"):
        assert ask(f"Xe địa hình size M dưới {amount} còn hàng không?")["products"] == [card]
    for amount in ("trên 13 triệu", "từ 13 đến 14 triệu", "dưới 12.591.000đ", "trên 12,591 triệu",
                   "trên 12 triệu và dưới 12,5 triệu"):
        assert not ask(f"Xe địa hình size M {amount} còn hàng không?")["products"]
    for amount in ("từ 12 đến 12,591 triệu", "trên 12.590.999 đồng", "từ 12.591.000 đến 13.000.000 đồng"):
        assert ask(f"Xe địa hình size M {amount} còn hàng không?")["products"] == [card]
    with rag_client.sessions.begin() as session:
        session.get(Promotion, sale_id).is_active = False
    assert not ask(filtered)["products"]
    regular = ask(question)
    assert regular["products"][0]["final_price_minor"] == 13_990_000
    assert "giá gốc" not in regular["answer"]


@pytest.mark.parametrize("admin", [False, True])
def test_bicycle_facts_and_gravel_followup(rag_client, monkeypatch, admin):
    monkeypatch.setattr(service.WorkersAI, "embed", MagicMock(side_effect=AssertionError("local facts")))
    with rag_client.sessions.begin() as session:
        category = Category(name="Xe gravel", slug="gravel")
        session.add(category)
        session.flush()
        for name, slug, price in [
            ("Xe đạp Gravel Cát Trắng G1", "cat-trang-g1", 16_490_000),
            ("Xe đạp Gravel G2", "gravel-g2", 22_000_000),
        ]:
            product = Product(category_id=category.id, name=name, slug=slug, product_type="bicycle")
            session.add(product)
            session.flush()
            if slug == "cat-trang-g1":
                session.add(BicycleSpecs(product_id=product.id, frame_material="Nhôm 6061",
                                         brake_type="Đĩa cơ", gear_count=11))
            variant = ProductVariant(product_id=product.id, sku=slug.upper(), size="M", unit_price_minor=price)
            session.add(variant)
            session.flush()
            session.add(Inventory(variant_id=variant.id, on_hand=9))
    if admin:
        sign_in("admin")
    url = "/api/v1/admin/ai/chat" if admin else "/api/v1/rag/chat"

    def ask(question, history=()):
        r = rag_client.post(url, json={"question": question, "history": history})
        assert r.status_code == 200, r.text
        return r.json()["data"]

    first = "Xe gravel nào còn hàng dưới 20 triệu?"
    assert "cỡ" in ask(first)["answer"]
    result = ask("Size M", [{"question": first, "variant_ids": []}])
    card, = result["products"]
    assert card["sku"] == "CAT-TRANG-G1"
    assert not ask("Xe gravel size M từ 18 đến 20 triệu còn hàng không?")["products"]
    assert [p["sku"] for p in ask("Xe gravel size M trên 20 triệu còn hàng không?")["products"]] == ["GRAVEL-G2"]
    facts = ask("Xe đạp Gravel Cát Trắng G1 dùng khung gì, phanh gì, có bao nhiêu tốc độ?")
    assert all(v in facts["answer"] for v in ("Nhôm 6061", "Đĩa cơ", "11"))
    assert "giá bán" not in facts["answer"]
    assert "chưa có dữ liệu" in ask("GRAVEL-G2 dùng khung gì?")["answer"]
    mixed = ask("CAT-TRANG-G1 phanh gì, giá và tồn kho?")["answer"]
    assert all(v in mixed for v in ("Đĩa cơ", "16.490.000", "còn 9"))
    assert not ask("CAT-TRANG-G1 phanh gì, còn hàng size L không?")["products"]
    assert not ask("CAT-TRANG-G1 phanh gì, giá dưới 15 triệu không?")["products"]
    follow = ask("Xe đó dùng khung gì?", [{"question": first, "variant_ids": [card["variant_id"]]}])
    assert "Nhôm 6061" in follow["answer"]


def test_scheduler_lock_retry_batch_and_cleanup(rag_client):
    from threading import Event
    from sqlalchemy.pool import NullPool
    from app.rag_scheduler import LOCK, run_cycle
    from app.model.rag import Document

    sessions = rag_client.sessions
    with sessions.begin() as session:
        category = Category(name="Bikes", slug="bikes")
        session.add(category)
        session.flush()
        for n in range(2):
            product = Product(category_id=category.id, name=f"Bike {n}", slug=f"bike-{n}", product_type="bicycle")
            session.add(product)
            session.flush()
            session.add(ProductVariant(product_id=product.id, sku=f"BIKE-{n}", unit_price_minor=100))
        session.add(Document(title="Manual", source_type="text", content="Keep this"))

    engine = create_engine(configs.DATABASE_URI, poolclass=NullPool, isolation_level="AUTOCOMMIT")
    provider = MagicMock()
    provider.embed.side_effect = RuntimeError("temporary outage")
    worker = service.RagService(RagRepository(sessions), provider, None, None, None)

    def cycle(cursor=0):
        return run_cycle(engine, worker, 1, cursor, Event())

    with engine.connect() as other:
        assert other.scalar(LOCK)
        assert cycle() == 0
        provider.embed.assert_not_called()
    first = cycle()
    assert first > 0 and not worker.repository.synced_hashes()
    assert any(row["action"] == "sync_failed" for row in worker.history())
    provider.embed.side_effect = lambda texts: [[1.0] * 1024 for _ in texts]
    second = cycle(first)
    assert second > first and len(worker.repository.synced_hashes()) == 1
    assert cycle(second) == first
    assert len(worker.repository.synced_hashes()) == 2
    with sessions.begin() as session:
        variant = session.query(ProductVariant).filter_by(product_id=first).one()
        variant.unit_price_minor = 200
        session.add(Inventory(variant_id=variant.id, on_hand=5, reserved=1))
    cycle()
    assert provider.embed.call_count == 3
    with sessions.begin() as session:
        session.get(Product, first).name = "Renamed"
        session.get(Product, second).is_active = False
    cycle()
    assert provider.embed.call_count == 4
    with sessions() as session:
        assert {d.title for d in session.query(Document)} == {"Manual", "Sản phẩm: Renamed (bike-0)"}


def test_scheduler_interval_and_recovery(monkeypatch):
    from app import rag_scheduler as scheduler

    stop = MagicMock()
    stop.is_set.side_effect = [False, False, True]
    monkeypatch.setattr(scheduler, "Event", lambda: stop)
    monkeypatch.setattr(scheduler.signal, "signal", MagicMock())
    monkeypatch.setattr(scheduler, "Container", MagicMock())
    cycle = MagicMock(side_effect=[RuntimeError("database unavailable"), 10])
    monkeypatch.setattr(scheduler, "run_cycle", cycle)
    monkeypatch.setattr(configs, "RAG_AUTO_SYNC_ENABLED", True)
    monkeypatch.setattr(configs, "RAG_SYNC_INTERVAL_MINUTES", 3)
    monkeypatch.setattr(configs, "RAG_SYNC_BATCH_SIZE", 5)
    scheduler.main()
    assert [call.args for call in stop.wait.call_args_list] == [(180,), (180,)]
    assert [call.args[2:4] for call in cycle.call_args_list] == [(5, 0), (5, 0)]

    monkeypatch.setattr(configs, "RAG_AUTO_SYNC_ENABLED", False)
    scheduler.main()
    stop.wait.assert_called_with()
    assert cycle.call_count == 2


def test_conversation_filters_selection_and_live_followups(rag_client, monkeypatch):
    provider = MagicMock(side_effect=AssertionError("shopping history must stay local"))
    monkeypatch.setattr(service.WorkersAI, "embed", provider)
    with rag_client.sessions.begin() as session:
        category = Category(name="Xe địa hình", slug="mtb")
        session.add(category)
        session.flush()
        for n, price, color in [(1, 12_000_000, "Đen"), (2, 9_000_000, "Đỏ"), (3, 15_000_000, "Đen")]:
            product = Product(category_id=category.id, name=f"Xe địa hình Velnori Trail {n}",
                              slug=f"velnori-trail-{n}", product_type="bicycle")
            session.add(product)
            session.flush()
            variant = ProductVariant(product_id=product.id, sku=f"CG-X-{n}", size="M",
                                     color=color, unit_price_minor=price)
            session.add(variant)
            session.flush()
            session.add(Inventory(variant_id=variant.id, on_hand=2))

    history = []
    url = "/api/v1/rag/chat"

    def ask(question):
        response = rag_client.post(url, json={"question": question, "history": history[-6:]})
        assert response.status_code == 200
        data = response.json()["data"]
        history.append({"question": question, "variant_ids": [p["variant_id"] for p in data["products"]]})
        return data

    assert "địa hình" in ask("Mình muốn mua xe đạp")["answer"]
    assert "Ngân sách" in ask("Đi địa hình")["answer"]
    assert "cỡ" in ask("Dưới 15 triệu")["answer"]
    options = ask("Size M")
    assert {p["sku"] for p in options["products"]} == {"CG-X-1", "CG-X-2"}
    assert "mẫu nào" in ask("Xe đó còn không?")["answer"]
    selected, = ask("CG-X-1")["products"]
    with rag_client.sessions.begin() as session:
        session.get(Inventory, selected["variant_id"]).reserved = 2
        session.get(ProductVariant, selected["variant_id"]).unit_price_minor = 11_000_000
    latest = ask("Mẫu đó còn không?")
    assert "còn 0" in latest["answer"] and "11.000.000" in latest["answer"]
    cheaper, = ask("Có loại rẻ hơn không?")["products"]
    assert cheaper["sku"] == "CG-X-2"
    assert not ask("Giá CG-UNKNOWN")["products"]
    history.clear()
    assert "SKU" in ask("Giá bao nhiêu?")["answer"]
    assert len(ask("Velnori Trail 1")["products"]) == 1
    assert "phải không" in ask("Giá xe Velnori")["answer"]
    history.clear()
    assert not ask("Mua xe địa hình dưới 15 triệu size M màu đen")["products"]
    assert len(ask("Màu đỏ")["products"]) == 1
    history.append({"question": "Bảo hành thế nào?", "variant_ids": []})
    assert not ask("Xe đó còn không?")["products"]
    assert rag_client.post(url, json={"question": "giá", "history": history * 7}).status_code == 422
    assert rag_client.post(url, json={"question": "giá", "history": [
        {"question": "xe", "variant_ids": [1], "price": 1}]}).status_code == 422
    provider.assert_not_called()
