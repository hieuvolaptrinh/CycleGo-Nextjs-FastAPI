"""Run from be with python -m catalog_demo.seed_local. Local demo only."""

from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy import create_engine, select
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.core.config import configs
from app.model.inventory import Inventory
from app.model.promotion import Promotion
from app.model.promotion_product import PromotionProduct
from app.model.shop import Product, ProductImage, ProductVariant
from catalog_demo.import_catalog import catalog, save

BASE = "/local-demo"
PUBLIC = Path(__file__).resolve().parents[2] / "fe" / "public"
SALE_NAME = "CycleGo demo -10%"


def load_demo(session):
    items = catalog(BASE)
    extra = []
    for row, obj, key, image in items:
        path = PUBLIC / "local-demo" / key
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.exists():
            path.write_bytes(image)
        elif path.read_bytes() != image:
            raise ValueError(f"Image conflict: {path}")
        if row["id"] in {"01", "04", "07", "08", "09", "10"}:
            pro = obj.model_copy(update={
                "name": obj.name + " Pro",
                "slug": obj.slug + "-pro",
                "sku": obj.sku + "-PRO",
                "initial_stock": 0 if row["id"] in {"01", "07"} else 5,
                "unit_price_minor": obj.unit_price_minor + 1_000_000,
            })
            extra.append((row, pro, key, image))
    items.extend(extra)
    save(session, items, True)
    for row, obj, _, _ in items:
        product = session.scalars(select(Product).where(Product.slug == obj.slug)).one()
        if not product.description:
            details = [row["color"]]
            if row["wheel"]:
                details.extend([row["material"], row["brake"], row["gears"] + " tốc độ"])
            product.description = obj.name + " · " + " · ".join(details)
        if not product.short_description:
            product.short_description = row["category"] + " · " + row["brand"]

    first = items[0][1]
    original = session.scalars(select(ProductVariant).where(ProductVariant.sku == first.sku)).one()
    # Supplemental lifestyle photos for exercising the gallery in local demos.
    for index, url in enumerate(["/images/cyclego/da-lat.webp", "/images/cyclego/hero.webp"], 1):
        if not (PUBLIC / url.lstrip("/")).is_file():
            raise FileNotFoundError(url)
        if not session.scalar(select(ProductImage.id).where(
            ProductImage.product_id == original.product_id, ProductImage.url == url
        )):
            session.add(ProductImage(product_id=original.product_id, url=url, sort_order=index))

    for size, quantity in [("S", 0), ("L", 3)]:
        sku = first.sku + "-" + size
        if session.scalar(select(ProductVariant.id).where(ProductVariant.sku == sku)):
            continue
        variant = ProductVariant(product_id=original.product_id, sku=sku, size=size,
                                 color=original.color, unit_price_minor=original.unit_price_minor + 200_000)
        session.add(variant)
        session.flush()
        session.add(Inventory(variant_id=variant.id, on_hand=quantity))

    if not session.scalar(select(Promotion.id).where(Promotion.name == SALE_NAME)):
        now = datetime.now(timezone.utc)
        sale = Promotion(name=SALE_NAME, kind="sale", discount_type="percent", discount_value=1000,
                         starts_at=now - timedelta(days=1), ends_at=now + timedelta(days=365))
        session.add(sale)
        session.flush()
        session.add(PromotionProduct(promotion_id=sale.id, product_id=original.product_id, min_quantity=1))


if __name__ == "__main__":
    url = make_url(configs.DATABASE_URI)
    if (url.host, url.port, url.database) != ("127.0.0.1", 15432, "cyclego"):
        raise SystemExit("Expected local CycleGo demo database")
    with Session(create_engine(url)) as session, session.begin():
        load_demo(session)
