"""Exercise the catalog importer only in the dedicated PostgreSQL test fixture."""

from io import BytesIO
from email.message import Message
from unittest.mock import Mock

import pytest
from sqlalchemy import func, select, text

from app.main import db
from app.model.inventory import Inventory
from app.model.promotion import Promotion
from app.model.shop import Category, Product, ProductImage, ProductVariant
from catalog_demo import import_catalog
from catalog_demo.import_catalog import GALLERY, catalog, demo_images, demo_items, save, save_demo


@pytest.mark.parametrize("upgrade", [False, True])
def test_catalog_import_is_repeatable(client, upgrade):
    origin = "https://demo.invalid/catalog"
    items = demo_items(origin)
    urls = [origin + path for path in GALLERY]
    images = demo_images(items, origin)
    assert len(images) == 22
    assert all(url == f"{origin}/{key}" and data for key, (url, data) in images.items())
    if upgrade:
        with db.session() as session:
            save(session, catalog(origin), True)
            session.commit()

    with db.session() as session:
        session.execute(text("SET TRANSACTION READ ONLY"))
        preview = save_demo(session, items, False, urls)
        assert sum(row["status"] == "planned" for row in preview) == (6 if upgrade else 26)

    for attempt in range(2):
        with db.session() as session:
            save_demo(session, items, True, urls)
            session.commit()
        with db.session() as session:
            for model, count in [(Product, 26), (ProductVariant, 28), (Inventory, 28),
                                 (ProductImage, 28), (Promotion, 1)]:
                assert session.scalar(select(func.count()).select_from(model)) == count
            counts = session.execute(select(Category.slug, func.count(Product.id))
                                     .join(Product, Product.category_id == Category.id)
                                     .group_by(Category.slug)).all()
            assert len(counts) == 6 and min(n for _, n in counts) >= 4
            bike = session.scalar(select(Product).where(Product.slug == items[0][1].slug))
            variant = session.scalar(select(ProductVariant).where(ProductVariant.sku == items[0][1].sku))
            stock = session.get(Inventory, variant.id)
            if attempt == 0:
                bike.description = "Edited by store admin"
                stock.on_hand = 7
                session.commit()
            else:
                assert bike.description == "Edited by store admin"
                assert stock.on_hand == 7

    detail = client.get("/api/v1/products/" + items[0][1].slug).json()["data"]
    assert len(detail["image_urls"]) == 3
    assert len(detail["variants"]) == 3
    assert any(v["available_quantity"] == 0 for v in detail["variants"])
    assert all(v["final_price_minor"] < v["unit_price_minor"] for v in detail["variants"])


def test_preview_rejects_size_sku_owned_by_another_product(client):
    items = demo_items("https://demo.invalid/catalog")
    with db.session() as session:
        save(session, items[:2], True)
        other = session.scalar(select(ProductVariant).where(ProductVariant.sku == items[1][1].sku))
        other.sku = items[0][1].sku + "-S"
        session.flush()
        with pytest.raises(ValueError, match="SKU"):
            save_demo(session, items[:1], False, GALLERY)
        session.rollback()

def test_existing_gallery_mismatch_does_not_replace_object(monkeypatch):
    client = Mock()
    response = BytesIO(b"changed")
    response.status = 200
    response.headers = Message()
    response.headers["Content-Type"] = "image/webp"
    monkeypatch.setattr(import_catalog, "urlopen", lambda url, timeout: response)
    created = []
    with pytest.raises(ValueError, match="mismatch"):
        import_catalog.upload(client, "demo", {"cover.webp": ("https://demo.invalid/cover.webp", b"original")}, created)
    client.put_object.assert_not_called()
    assert not created


def test_import_requires_explicit_test_database(monkeypatch):
    cfg = dict.fromkeys(("DB_USER", "DB_PASSWORD", "MINIO_BUCKET", "MINIO_ACCESS_KEY", "MINIO_SECRET_KEY"), "fixture")
    cfg.update(DB_HOST="127.0.0.1", DB_PORT="25432", DB_NAME="catalog_test", MINIO_ENDPOINT="127.0.0.1:9100")
    monkeypatch.setattr(import_catalog, "dotenv_values", lambda *args, **kwargs: cfg)
    with pytest.raises(SystemExit, match="test-database"):
        import_catalog.run(True, "other")
