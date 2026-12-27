"""Decode catalog photos and stage private objects until the product save succeeds."""

import logging
from contextlib import contextmanager
from io import BytesIO
from uuid import uuid4

from fastapi import HTTPException, UploadFile
from minio import Minio
from minio.error import MinioException, S3Error
from PIL import Image, ImageOps
from urllib3.exceptions import HTTPError

from app.core.config import configs

MAX_UPLOAD = 5 * 1024 * 1024
MAX_BATCH = 25 * 1024 * 1024
MAX_BYTES = 4 * 1024 * 1024


def webp(file: UploadFile) -> bytes:
    try:
        with Image.open(file.file, formats=["JPEG", "PNG", "WEBP"]) as source:
            if source.width * source.height > 20_000_000 or getattr(source, "is_animated", False):
                raise HTTPException(422, "Chọn ảnh tĩnh tối đa 20 megapixel.")
            source.thumbnail((2048, 2048))
            image = ImageOps.exif_transpose(source)
            image.info.clear()
            output = BytesIO()
            image.save(output, "WEBP", quality=90)
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError) as exc:
        raise HTTPException(422, "Ảnh không hợp lệ. Chọn tệp JPG, PNG hoặc WebP.") from exc
    if output.tell() > MAX_BYTES:
        raise HTTPException(413, "Ảnh sau xử lý quá lớn. Vui lòng chọn ảnh nhỏ hơn.")
    return output.getvalue()


@contextmanager
def stage_photos(client: Minio, files: list[UploadFile], base: str):
    if any(not f.size or f.size > MAX_UPLOAD for f in files):
        raise HTTPException(413, "Mỗi ảnh phải có dữ liệu và không vượt quá 5 MB.")
    if sum(f.size or 0 for f in files) > MAX_BATCH:
        raise HTTPException(413, "Tổng dung lượng ảnh mỗi lần lưu tối đa 25 MB.")

    bucket = configs.CATALOG_MINIO_BUCKET
    keys: list[str] = []
    saved = False
    try:
        if files and not client.bucket_exists(bucket):
            try:
                client.make_bucket(bucket)
            except S3Error as exc:
                if exc.code != "BucketAlreadyOwnedByYou":
                    raise
        for file in files:
            data = webp(file)
            key = f"uploads/{uuid4()}.webp"
            client.put_object(bucket, key, BytesIO(data), len(data), "image/webp")
            keys.append(key)
        yield [f"{base.rstrip('/')}/{bucket}/{key}" for key in keys]
        saved = True
    except (MinioException, HTTPError, OSError) as exc:
        raise HTTPException(502, "Không thể lưu ảnh sản phẩm. Vui lòng thử lại.") from exc
    finally:
        if not saved:
            for key in keys:
                try:
                    client.remove_object(bucket, key)
                except (MinioException, HTTPError, OSError):
                    logging.getLogger(__name__).warning("Could not remove staged image %s", key)
