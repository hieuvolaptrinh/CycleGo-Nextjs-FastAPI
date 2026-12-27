"""Serve catalog covers and generated WebP uploads from a private bucket."""

import csv
from functools import lru_cache
from uuid import UUID

from fastapi import APIRouter, HTTPException, Response
from minio import Minio
from minio.error import MinioException, S3Error
from urllib3 import PoolManager, Timeout
from urllib3.exceptions import HTTPError

from app.core.config import configs
from app.services.product_media import MAX_BYTES

router = APIRouter(tags=["catalog"])


@lru_cache
def cover_slugs() -> frozenset[str]:
    path = configs.PROJECT_ROOT / "catalog_demo" / "products.csv"
    with path.open(encoding="utf-8", newline="") as rows:
        return frozenset(row["slug"] for row in csv.DictReader(rows))


@lru_cache
def catalog_client() -> Minio:
    return Minio(
        configs.CATALOG_MINIO_ENDPOINT,
        configs.MINIO_ACCESS_KEY,
        configs.MINIO_SECRET_KEY,
        secure=configs.MINIO_SECURE,
        http_client=PoolManager(timeout=Timeout(connect=3, read=8), retries=False),
    )


@router.get(
    "/media/{bucket}/products/{slug}/cover.webp",
    response_class=Response,
    responses={200: {"content": {"image/webp": {}}}, 404: {}, 502: {}},
)
def product_cover(bucket: str, slug: str) -> Response:
    if bucket != configs.CATALOG_MINIO_BUCKET or slug not in cover_slugs():
        raise HTTPException(404, "Cover not found")
    return read_image(bucket, f"products/{slug}/cover.webp")


@router.get(
    "/media/{bucket}/uploads/{image_id}.webp",
    response_class=Response,
    responses={200: {"content": {"image/webp": {}}}, 404: {}, 502: {}},
)
def uploaded_image(bucket: str, image_id: UUID) -> Response:
    if bucket != configs.CATALOG_MINIO_BUCKET:
        raise HTTPException(404, "Image not found")
    return read_image(bucket, f"uploads/{image_id}.webp")


def read_image(bucket: str, key: str) -> Response:
    try:
        obj = catalog_client().get_object(bucket, key)
        try:
            data = obj.read(MAX_BYTES + 1)
        finally:
            obj.close()
            obj.release_conn()
    except S3Error as exc:
        if exc.code == "NoSuchKey":
            raise HTTPException(404, "Cover not found") from exc
        raise HTTPException(502, "Catalog storage unavailable") from exc
    except (MinioException, HTTPError, OSError) as exc:
        raise HTTPException(502, "Catalog storage unavailable") from exc
    if len(data) > MAX_BYTES or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        raise HTTPException(502, "Invalid catalog image")
    return Response(
        data,
        media_type="image/webp",
        headers={"Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff"},
    )
