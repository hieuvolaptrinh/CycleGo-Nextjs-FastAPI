from unittest.mock import Mock

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from minio.error import S3Error

from app.api.v1.endpoints import catalog_media


@pytest.fixture
def media(monkeypatch):
    storage = Mock()
    monkeypatch.setattr(catalog_media, "catalog_client", lambda: storage)
    monkeypatch.setattr(catalog_media.configs, "CATALOG_MINIO_BUCKET", "cyclego-catalog")
    app = FastAPI()
    app.include_router(catalog_media.router, prefix="/api/v1")
    with TestClient(app) as http:
        yield http, storage


URL = "/api/v1/media/cyclego-catalog/products/velnori-dinh-may-29/cover.webp"


def test_public_cover(media):
    http, storage = media
    obj = storage.get_object.return_value
    data = (catalog_media.configs.PROJECT_ROOT / "catalog_demo/images/01.webp").read_bytes()
    obj.read.return_value = data
    response = http.get(URL)
    assert response.status_code == 200
    assert response.headers["content-type"] == "image/webp"
    assert response.content == data
    storage.get_object.assert_called_once_with("cyclego-catalog", "products/velnori-dinh-may-29/cover.webp")
    obj.close.assert_called_once()
    obj.release_conn.assert_called_once()


def test_unlisted_objects_never_reach_storage(media):
    http, storage = media
    for path in (URL.replace("cyclego-catalog", "private"), URL.replace("velnori-dinh-may-29", "unknown"),
                 URL.replace("cover.webp", "avatar.jpg")):
        assert http.get(path).status_code == 404
    storage.get_object.assert_not_called()


@pytest.mark.parametrize("code,status", [("NoSuchKey", 404), ("AccessDenied", 502)])
def test_storage_errors(media, code, status):
    http, storage = media
    storage.get_object.side_effect = S3Error(
        response=None, code=code, message="private info", resource="/", request_id="id", host_id="host"
    )
    response = http.get(URL)
    assert response.status_code == status
    assert "private info" not in response.text


def test_invalid_cover(media):
    http, storage = media
    storage.get_object.return_value.read.return_value = b"<html>error</html>"
    assert http.get(URL).status_code == 502
