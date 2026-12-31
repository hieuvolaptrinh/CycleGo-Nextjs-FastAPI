"""From be/: python -m catalog_demo.import_catalog [--apply --test-database NAME]. Demo VPS only."""

import argparse
import csv
import io
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen

from alembic.config import Config
from alembic.script import ScriptDirectory
from dotenv import dotenv_values
from minio import Minio
from minio.error import S3Error
from sqlalchemy import URL, create_engine, func, or_, select, text
from sqlalchemy.orm import Session

from app.model.inventory import Inventory
from app.model.promotion import Promotion
from app.model.promotion_product import PromotionProduct
from app.model.shop import Brand, Category, Product, ProductImage, ProductVariant
from app.repository.admin_product_repository import AdminProductRepository
from app.schema.admin_product_schema import AdminProductCreate

ROOT = Path(__file__).resolve().parent
PUBLIC = Path(__file__).resolve().parents[2] / "fe" / "public"
SALE_NAME = "CycleGo demo -10%"


CATEGORIES = {
    "Xe địa hình": "xe-dia-hinh",
    "Xe đạp đường trường": "xe-dap-duong-truong",
    "Xe đạp Gravel": "xe-dap-gravel",
    "Xe đạp thành phố": "xe-dap-thanh-pho",
    "Linh kiện": "linh-kien",
    "Phụ kiện": "phu-kien",
}


class CatalogConflict(ValueError):
    """A demo identifier or media object is already owned by different data."""


def catalog(base):
    with (ROOT / "products.csv").open(encoding="utf-8", newline="") as file:
        rows = list(csv.DictReader(file))
    if [r["id"] for r in rows] != [f"{n:02}" for n in range(1, 21)]:
        raise ValueError("Unexpected product IDs")
    seen = set()
    slugs = set()
    items = []
    for r in rows:
        image = (ROOT / "images" / (r["id"] + ".webp")).read_bytes()
        key = f"products/{r['slug']}/cover.webp"
        if image[8:12] != b"WEBP" or image in seen or r["slug"] in slugs:
            raise ValueError(key)
        seen.add(image)
        slugs.add(r["slug"])
        specs = None
        if r["wheel"]:
            specs = dict(wheel_size_inches=r["wheel"], frame_material=r["material"],
                         brake_type=r["brake"], gear_count=int(r["gears"]))
        name = f"{r['brand']} {r['model']}"
        if specs:
            name = r["category"] + " " + name
        obj = AdminProductCreate(
            name=name, slug=r["slug"], category_id=1, brand_id=1,
            product_type="bicycle" if specs else "accessory",
            sku="CG-D27-" + r["id"], unit_price_minor=int(r["vnd"]),
            initial_stock=int(r["stock"]), bicycle_specs=specs, image_urls=[f"{base}/{key}"],
        )
        items.append((r, obj, key, image))
    return items


def demo_items(base):
    items = catalog(base)
    extra = []
    for row, obj, key, image in items:
        if row["id"] in {"01", "04", "07", "08", "09", "10"}:
            pro = obj.model_copy(update={
                "name": obj.name + " Pro",
                "slug": obj.slug + "-pro",
                "sku": obj.sku + "-PRO",
                "initial_stock": 0 if row["id"] in {"01", "07"} else 5,
                "unit_price_minor": obj.unit_price_minor + 1_000_000,
            })
            extra.append((row, pro, key, image))
    return items + extra


GALLERY = ["/images/cyclego/da-lat.webp", "/images/cyclego/hero.webp"]


def demo_images(items, base):
    images = {key: (obj.image_urls[0], image) for _, obj, key, image in items}
    for path in GALLERY:
        images[path.lstrip("/")] = (base + path,
                                     (PUBLIC / path.lstrip("/")).read_bytes())
    return images


def lookup(session, model, name, slug, apply):
    entry = session.scalars(select(model).where(or_(
        func.lower(func.trim(model.name)) == name.lower(), model.slug == slug
    ))).one_or_none()
    if entry:
        if entry.name.strip().lower() != name.lower():
            raise CatalogConflict(f"Conflicting slug {slug}")
        return entry.id
    if apply:
        entry = model(name=name, slug=slug)
        session.add(entry)
        session.flush()
        return entry.id


def save(session, items, apply):
    repo = AdminProductRepository()
    result = []
    for r, obj, key, _ in items:
        cat = lookup(session, Category, r["category"], CATEGORIES[r["category"]], apply)
        brand = lookup(session, Brand, r["brand"], r["brand"].lower(), apply)
        existing = session.scalars(select(Product).where(or_(
            Product.slug == obj.slug, func.lower(Product.name) == obj.name.lower()
        ))).one_or_none()
        variant = session.scalar(select(ProductVariant).where(ProductVariant.sku == obj.sku))
        if existing or variant:
            if not (existing and variant and variant.product_id == existing.id
                    and existing.category_id == cat and existing.brand_id == brand
                    and existing.slug == obj.slug and existing.name == obj.name
                    and session.scalar(select(ProductImage.id).where(
                        ProductImage.product_id == existing.id, ProductImage.url == obj.image_urls[0]
                    ))):
                raise CatalogConflict(f"Conflict: {obj.slug}")
            product = existing
            status = "existing"
        elif apply:
            obj.category_id, obj.brand_id = cat, brand
            product = repo.create_product(session, **dict(obj))
            variant = session.scalars(select(ProductVariant).where(
                ProductVariant.product_id == product.id)).one()
            variant.size, variant.color = r["size"] or None, r["color"]
            session.flush()
            status = "created"
        else:
            product = None
            status = "planned"
        result.append(dict(id=product.id if product else None, sku=obj.sku, key=key, status=status))
    return result


def save_demo(session, items, apply, gallery_urls):
    report = save(session, items, apply)
    first = items[0][1]
    original = session.scalar(select(ProductVariant).where(ProductVariant.sku == first.sku))
    sizes = []
    for size, quantity in [("S", 0), ("L", 3)]:
        sku = first.sku + "-" + size
        existing = session.scalar(select(ProductVariant).where(ProductVariant.sku == sku))
        if existing:
            if not original or existing.product_id != original.product_id or existing.size != size:
                raise CatalogConflict(f"Conflicting SKU: {sku}")
        else:
            sizes.append((sku, size, quantity))
    sale = session.scalars(select(Promotion).where(Promotion.name == SALE_NAME)).one_or_none()
    now = datetime.now(timezone.utc)
    if sale:
        targets = session.scalars(select(PromotionProduct).where(
            PromotionProduct.promotion_id == sale.id
        )).all()
        if (not original or sale.kind != "sale" or sale.discount_type != "percent"
                or not sale.is_active or sale.starts_at > now or (sale.ends_at and sale.ends_at <= now)
                or sale.discount_value != 1000 or len(targets) != 1
                or targets[0].product_id != original.product_id or targets[0].min_quantity != 1):
            raise CatalogConflict("Conflicting demo promotion")
    report[0]["new_sizes"] = [size for _, size, _ in sizes]
    report[0]["promotion"] = "existing" if sale else "created" if apply else "planned"
    if not apply:
        return report

    for (row, obj, _, _), entry in zip(items, report, strict=True):
        product = session.get(Product, entry["id"])
        if entry["status"] == "existing" and (not product.description or not product.short_description):
            product.version += 1
        if not product.description:
            details = [row["color"]]
            if row["wheel"]:
                details.extend([row["material"], row["brake"], row["gears"] + " tốc độ"])
            product.description = obj.name + " · " + " · ".join(details)
        if not product.short_description:
            product.short_description = row["category"] + " · " + row["brand"]

    for index, url in enumerate(gallery_urls, 1):
        if not session.scalar(select(ProductImage.id).where(
            ProductImage.product_id == original.product_id, ProductImage.url == url
        )):
            session.add(ProductImage(product_id=original.product_id, url=url, sort_order=index))

    for sku, size, quantity in sizes:
        variant = ProductVariant(product_id=original.product_id, sku=sku, size=size,
                                 color=original.color, unit_price_minor=original.unit_price_minor + 200_000)
        session.add(variant)
        session.flush()
        session.add(Inventory(variant_id=variant.id, on_hand=quantity))

    if not sale:
        sale = Promotion(name=SALE_NAME, kind="sale", discount_type="percent", discount_value=1000,
                         starts_at=now - timedelta(days=1), ends_at=now + timedelta(days=365))
        session.add(sale)
        session.flush()
        session.add(PromotionProduct(promotion_id=sale.id, product_id=original.product_id, min_quantity=1))
    session.flush()
    return report


def upload(client, bucket, images, created):
    for key, (url, data) in images.items():
        try:
            client.stat_object(bucket, key)
        except S3Error as exc:
            if exc.code != "NoSuchKey":
                raise
            result = client.put_object(bucket, key, io.BytesIO(data), len(data), "image/webp")
            created.append((key, result.etag, result.version_id))
        verify_image(key, url, data)


def verify_image(key, url, data):
    with urlopen(url, timeout=12) as response:
        if (response.status != 200 or response.headers.get_content_type() != "image/webp"
                or response.read(len(data) + 1) != data):
            raise CatalogConflict(f"Public image mismatch: {key}")


def run(apply, test_database=None):
    cfg = dotenv_values(ROOT.parent / ".env.vps", interpolate=False)
    required = ("DB_USER", "DB_PASSWORD", "DB_NAME", "MINIO_BUCKET", "MINIO_ACCESS_KEY",
                "MINIO_SECRET_KEY")
    missing = [k for k in required if not cfg.get(k)]
    if missing:
        raise SystemExit("Missing in be/.env.vps: " + ", ".join(missing))
    if (cfg.get("DB_HOST") != "127.0.0.1" or cfg.get("DB_PORT") not in {"25432", "25433"}
            or cfg.get("MINIO_ENDPOINT") != "127.0.0.1:9100"):
        raise SystemExit("Expected CycleGo SSH tunnels on 25432 or 25433 and 9100")
    if apply and (not test_database or test_database != cfg["DB_NAME"]):
        raise SystemExit("Confirm the isolated test database with --test-database NAME")
    public = (cfg.get("CATALOG_PUBLIC_URL")
              or cfg.get("MINIO_PUBLIC_URL") or "").rstrip("/")
    parsed = urlsplit(public)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.query or parsed.fragment:
        raise SystemExit("Expected an HTTPS CATALOG_PUBLIC_URL")
    bucket = cfg["MINIO_BUCKET"]
    base = f"{public}/{bucket}"
    items = demo_items(base)
    images = demo_images(items, base)
    gallery_urls = [base + path for path in GALLERY]
    client = Minio(cfg["MINIO_ENDPOINT"], cfg["MINIO_ACCESS_KEY"], cfg["MINIO_SECRET_KEY"],
                   secure=cfg.get("MINIO_SECURE", "false").lower() == "true")
    engine = create_engine(URL.create("postgresql+psycopg2", username=cfg["DB_USER"],
                           password=cfg["DB_PASSWORD"], host="127.0.0.1", port=int(cfg["DB_PORT"]),
                           database=cfg["DB_NAME"]), connect_args={"connect_timeout": 6})
    created = []
    with Session(engine) as session:
        session.execute(text("SET TRANSACTION READ ONLY"))
        versions = session.scalars(text("SELECT version_num FROM alembic_version")).all()
        print("Alembic:", versions)
        config = Config(str(ROOT.parent / "alembic.ini"))
        config.set_main_option("script_location", str(ROOT.parent / "migrations"))
        heads = ScriptDirectory.from_config(config).get_heads()
        if sorted(versions) != sorted(heads):
            raise SystemExit("Review schema compatibility before importing")
        report = save_demo(session, items, False, gallery_urls)
        session.rollback()
        if not client.bucket_exists(bucket):
            raise SystemExit("Catalog bucket missing")
        if not apply:
            for key, (url, data) in images.items():
                try:
                    client.stat_object(bucket, key)
                except S3Error as exc:
                    if exc.code != "NoSuchKey":
                        raise
                    print("Missing image:", key)
                else:
                    verify_image(key, url, data)
        if apply:
            existing_keys = {row["key"] for row in report if row["status"] == "existing"}
            if report[0]["status"] == "existing":
                existing_keys.update(path.lstrip("/") for path in GALLERY)
            try:
                upload(client, bucket, images, created)
                session.execute(text("SET LOCAL lock_timeout = '5s'"))
                report = save_demo(session, items, True, gallery_urls)
            except Exception:
                session.rollback()
                for key, etag, version in created:
                    if key not in existing_keys and client.stat_object(bucket, key).etag == etag:
                        client.remove_object(bucket, key, version_id=version)
                raise
            # On uncertain commit outcome retain objects until DB state is verified.
            session.commit()
        print(json.dumps({"products": report, "uploaded": created}, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--test-database", help="Exact name of the confirmed demo/test database")
    try:
        args = parser.parse_args()
        run(args.apply, args.test_database)
    except CatalogConflict as exc:
        raise SystemExit(f"Check catalog data: {exc}") from None
    except Exception as exc:
        raise SystemExit(f"Import stopped: {type(exc).__name__} ({getattr(exc, 'code', '')})") from None
