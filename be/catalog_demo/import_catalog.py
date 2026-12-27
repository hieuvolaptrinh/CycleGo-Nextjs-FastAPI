"""From be/: python -m catalog_demo.import_catalog [--apply]. Demo VPS only."""

import argparse
import csv
import io
import json
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen

from dotenv import dotenv_values
from minio import Minio
from minio.error import S3Error
from sqlalchemy import URL, create_engine, func, or_, select, text
from sqlalchemy.orm import Session

from app.model.shop import Brand, Category, Product, ProductImage, ProductVariant
from app.repository.admin_product_repository import AdminProductRepository
from app.schema.admin_product_schema import AdminProductCreate

ROOT = Path(__file__).resolve().parent
CATEGORIES = {
    "Xe địa hình": "xe-dia-hinh",
    "Xe đạp đường trường": "xe-dap-duong-truong",
    "Xe đạp Gravel": "xe-dap-gravel",
    "Xe đạp thành phố": "xe-dap-thanh-pho",
    "Linh kiện": "linh-kien",
    "Phụ kiện": "phu-kien",
}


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


def lookup(session, model, name, slug, apply):
    entry = session.scalars(select(model).where(or_(
        func.lower(func.trim(model.name)) == name.lower(), model.slug == slug
    ))).one_or_none()
    if entry:
        if entry.name.strip().lower() != name.lower():
            raise ValueError(f"Conflicting slug {slug}")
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
                    and existing.slug == obj.slug and existing.name == obj.name
                    and session.scalar(select(ProductImage.id).where(
                        ProductImage.product_id == existing.id, ProductImage.url == obj.image_urls[0]
                    ))):
                raise ValueError(f"Conflict: {obj.slug}")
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


def upload(client, bucket, items, created):
    for _, obj, key, data in items:
        try:
            client.stat_object(bucket, key)
        except S3Error as exc:
            if exc.code != "NoSuchKey":
                raise
            result = client.put_object(bucket, key, io.BytesIO(data), len(data), "image/webp")
            created.append((key, result.etag, result.version_id))
        with urlopen(obj.image_urls[0], timeout=12) as response:
            if (response.status != 200 or response.headers.get_content_type() != "image/webp"
                    or response.read(len(data) + 1) != data):
                raise ValueError(f"Public image mismatch: {key}")


def run(apply):
    cfg = dotenv_values(ROOT.parent / ".env.vps", interpolate=False)
    required = ("DB_USER", "DB_PASSWORD", "DB_NAME", "MINIO_BUCKET", "MINIO_ACCESS_KEY",
                "MINIO_SECRET_KEY")
    missing = [k for k in required if not cfg.get(k)]
    if missing:
        raise SystemExit("Missing in be/.env.vps: " + ", ".join(missing))
    if (cfg.get("DB_HOST") != "127.0.0.1" or cfg.get("DB_PORT") not in {"25432", "25433"}
            or cfg.get("MINIO_ENDPOINT") != "127.0.0.1:9100"):
        raise SystemExit("Expected CycleGo SSH tunnels on 25432 or 25433 and 9100")
    local = dotenv_values(ROOT.parent / ".env", interpolate=False)
    public = (cfg.get("CATALOG_PUBLIC_URL") or local.get("CATALOG_PUBLIC_URL")
              or cfg.get("MINIO_PUBLIC_URL") or "").rstrip("/")
    if not public and not apply:
        print("Checking database only. No public image origin configured.")
        public = "https://preview.invalid"
    parsed = urlsplit(public)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.query or parsed.fragment:
        raise SystemExit("Expected an HTTPS CATALOG_PUBLIC_URL")
    bucket = cfg["MINIO_BUCKET"]
    items = catalog(f"{public}/{bucket}")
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
        if apply and versions != ["e02a4a947f11"]:
            raise SystemExit("Review schema compatibility before importing")
        report = save(session, items, False)
        session.rollback()
        if not client.bucket_exists(bucket):
            raise SystemExit("Catalog bucket missing")
        if apply:
            existing_keys = {row["key"] for row in report if row["status"] == "existing"}
            try:
                upload(client, bucket, items, created)
                session.execute(text("SET LOCAL lock_timeout = '5s'"))
                report = save(session, items, True)
            except Exception:
                session.rollback()
                for key, etag, version in created:
                    if key not in existing_keys and client.stat_object(bucket, key).etag == etag:
                        client.remove_object(bucket, key, version_id=version)
                raise
            # On uncertain commit outcome retain objects until DB state is verified.
            session.commit()
        print(json.dumps(report, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    try:
        run(parser.parse_args().apply)
    except Exception as exc:
        raise SystemExit(f"Import stopped: {type(exc).__name__} ({getattr(exc, 'code', '')})") from None
