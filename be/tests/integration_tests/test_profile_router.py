"""TK06/TK07 HTTP checks with real PostgreSQL, login sessions and isolated schemas.

Run with --noconftest; this fixture never drops application tables.
"""
import json
import os
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.schema import CreateSchema, DropSchema
from sqlmodel import SQLModel

from app.core.config import configs
from app.main import app_creator
from app.model.auth_session import AuthSession
from app.model.user import User
from app.model.user_address import UserAddress
from app.repository.address_repository import AddressRepository
from app.repository.user_repository import UserRepository

ADDRESS = {"label": "Home", "recipient_name": "Nguyen An", "recipient_phone": "0901234567",
           "address_text": "12 Nguyen Van Bao", "city": "Ho Chi Minh City", "postal_code": "70000"}


@pytest.fixture
def account_api(monkeypatch):
    if configs.DB_HOST not in {"localhost", "127.0.0.1", "::1"} or not configs.DB_NAME.endswith("_test"):
        pytest.skip("Requires a dedicated local PostgreSQL database ending in _test")
    monkeypatch.setattr(configs, "SECRET_KEY", "tk06-local-test-signing-key")
    schema = f"profile_{uuid4().hex}"
    engine = create_engine(configs.DATABASE_URI, connect_args={"options": f"-c search_path={schema} -c lock_timeout=5000"})
    try:
        with engine.begin() as conn:
            conn.execute(CreateSchema(schema))
            SQLModel.metadata.create_all(conn, tables=[m.__table__ for m in (User, AuthSession, UserAddress)])
        sessions = sessionmaker(engine, autoflush=False)
        container = app_creator.container
        with container.user_repository.override(UserRepository(sessions)), container.address_repository.override(AddressRepository(sessions)):
            with TestClient(app_creator.app) as client:
                accounts = []
                for name, email in (("Nguyen An", "an@example.com"), ("Tran Binh", "binh@example.com")):
                    response = client.post("/api/v1/auth/sign-up", data={"full_name": name, "email": email,
                        "password": "sample-password", "phone_number": "0901234567"})
                    assert response.status_code == 201, response.text
                    data = response.json()["data"]
                    accounts.append(({"Authorization": f"Bearer {data['access_token']}"}, data["user_info"]["id"]))
                yield client, accounts, sessions
    finally:
        with engine.begin() as conn:
            conn.execute(DropSchema(schema, cascade=True, if_exists=True))
        engine.dispose()


def test_profile_addresses_checkout_and_two_accounts(account_api):
    client, ((an, an_id), (binh, binh_id)), sessions = account_api
    evidence = []

    def record(method, path, headers, **kwargs):
        response = client.request(method, path, headers=headers, **kwargs)
        evidence.append({"method": method, "path": path, "account": "An" if headers == an else "Binh",
            "status": response.status_code, "response": response.json() if response.content else None})
        return response

    response = record("PATCH", "/api/v1/user/me", an, json={"full_name": "  Nguyen An Updated  ", "phone_number": "0912345678"})
    assert response.status_code == 200
    assert response.json()["data"]["full_name"] == "Nguyen An Updated"
    assert "password" not in response.json()["data"]
    assert record("GET", "/api/v1/user/me", binh).json()["data"]["full_name"] == "Tran Binh"
    response = record("POST", "/api/v1/user/me/addresses", an, json=ADDRESS)
    assert response.status_code == 201
    address = response.json()["data"]
    assert address["is_default"] is True
    address_id = address["id"]
    assert record("GET", "/api/v1/user/me/addresses", an).json()["data"] == [address]
    assert record("GET", "/api/v1/user/me/addresses", binh).json()["data"] == []
    for method, kwargs in (("PATCH", {"json": {"recipient_name": "Intruder"}}), ("DELETE", {})):
        assert record(method, f"/api/v1/user/me/addresses/{address_id}", binh, **kwargs).status_code == 404
    assert record("GET", f"/api/v1/user/{an_id}", binh).status_code == 403
    assert record("PATCH", f"/api/v1/user/{an_id}", binh, json={"name": "Intruder"}).status_code == 403
    assert record("PATCH", "/api/v1/user/me", an, json={"phone_number": "abc"}).status_code == 422
    assert record("POST", "/api/v1/user/me/addresses", an, json={"label": "Missing"}).status_code == 422
    with sessions() as session:
        assert session.get(User, an_id).phone_number == "0912345678"
        assert session.get(User, binh_id).full_name == "Tran Binh"
        assert session.get(UserAddress, address_id).recipient_name == ADDRESS["recipient_name"]
    if os.getenv("TK06_EVIDENCE_PATH"):
        with open(os.environ["TK06_EVIDENCE_PATH"], "w", encoding="utf-8") as file:
            json.dump(evidence, file, indent=2, ensure_ascii=False)


@pytest.mark.parametrize("payload", [{}, {"full_name": "   "}, {"full_name": None}, {"phone_number": None},
    {"phone_number": "12"}, {"phone_number": "1234567abc"}, {"email": "invalid"}, {"email": None},
    {"role": "admin"}, {"user_id": 2}, {"full_name": "X" * 101}])
def test_invalid_profile_is_422(account_api, payload):
    client, ((headers, _), _), _ = account_api
    response = client.patch("/api/v1/user/me", headers=headers, json=payload)
    assert response.status_code == 422, response.text
    assert response.json()["errors"]


@pytest.mark.parametrize("payload", [{}, {"recipient_phone": "abc"}, {"city": " "}, {"recipient_name": None},
    {"is_default": None}, {"user_id": 2}])
def test_invalid_address_patch_is_422(account_api, payload):
    client, ((headers, _), _), _ = account_api
    address_id = client.post("/api/v1/user/me/addresses", headers=headers, json=ADDRESS).json()["data"]["id"]
    response = client.patch(f"/api/v1/user/me/addresses/{address_id}", headers=headers, json=payload)
    assert response.status_code == 422, response.text


def test_default_switch_delete_and_partial_update(account_api):
    client, ((headers, _), _), _ = account_api
    first = client.post("/api/v1/user/me/addresses", headers=headers, json=ADDRESS).json()["data"]
    second = client.post("/api/v1/user/me/addresses", headers=headers,
        json={**ADDRESS, "label": "Work", "is_default": True}).json()["data"]
    assert [row["id"] for row in client.get("/api/v1/user/me/addresses", headers=headers).json()["data"] if row["is_default"]] == [second["id"]]
    path = f"/api/v1/user/me/addresses/{first['id']}"
    response = client.patch(path, headers=headers, json={"is_default": True, "city": "Ha Noi"})
    assert response.status_code == 200, response.text
    assert response.json()["data"]["recipient_phone"] == ADDRESS["recipient_phone"]
    assert client.patch(path, headers=headers, json={"is_default": False}).status_code == 422
    assert client.delete(path, headers=headers).status_code == 204
    remaining = client.get("/api/v1/user/me/addresses", headers=headers).json()["data"]
    assert len(remaining) == 1 and remaining[0]["is_default"]
    assert client.delete(f"/api/v1/user/me/addresses/{second['id']}", headers=headers).status_code == 204
    assert client.get("/api/v1/user/me/addresses", headers=headers).json()["data"] == []


def test_duplicate_email_rolls_back_and_auth_is_required(account_api):
    client, ((headers, _), _), _ = account_api
    response = client.patch("/api/v1/user/me", headers=headers, json={"email": " BINH@example.com "})
    assert response.status_code == 400
    assert client.get("/api/v1/user/me", headers=headers).json()["data"]["email"] == "an@example.com"
    for method, path, payload in (("GET", "/api/v1/user/me/addresses", None),
        ("PATCH", "/api/v1/user/me", {"full_name": "Guest"}),
        ("POST", "/api/v1/user/me/addresses", ADDRESS),
        ("PATCH", "/api/v1/user/me/addresses/1", {"is_default": True}),
        ("DELETE", "/api/v1/user/me/addresses/1", None)):
        assert client.request(method, path, json=payload).status_code in (401, 403)
    openapi = client.get("/api/openapi.json").json()
    assert "201" in openapi["paths"]["/api/v1/user/me/addresses"]["post"]["responses"]
    assert "204" in openapi["paths"]["/api/v1/user/me/addresses/{address_id}"]["delete"]["responses"]


def test_concurrent_defaults_have_one_winner(account_api):
    _, ((_, user_id), _), sessions = account_api
    barrier = Barrier(2)

    def save(label):
        barrier.wait(timeout=5)
        return AddressRepository(sessions).save(user_id, {**ADDRESS, "label": label, "is_default": True})

    with ThreadPoolExecutor(max_workers=2) as pool:
        rows = list(pool.map(save, ["Home", "Work"]))
    assert len({row.id for row in rows}) == 2
    with sessions() as session:
        addresses = session.scalars(select(UserAddress).where(UserAddress.user_id == user_id)).all()
        assert sum(row.is_default for row in addresses) == 1


@pytest.mark.parametrize("phone", ["12345678", "123456789012345", "+84 (90) 123-45.67", "  0912345678  "])
def test_profile_reload_uses_persisted_contact_details(account_api, phone):
    client, ((headers, user_id), (other, _)), sessions = account_api
    response = client.patch("/api/v1/user/me", headers=headers,
        json={"full_name": "  Nguyễn An TK07  ", "phone_number": phone})
    assert response.status_code == 200, response.text
    saved = response.json()["data"]
    assert saved["full_name"] == "Nguyễn An TK07"
    assert saved["phone_number"] == phone.strip()
    assert saved["email"] == "an@example.com"
    assert not {"password", "password_hash", "auth_sessions"}.intersection(saved)
    # A fresh HTTP client has no cached account state or sign-in response.
    with TestClient(app_creator.app) as reloaded:
        for path in ("/api/v1/user/me", "/api/v1/auth/me"):
            result = reloaded.get(path, headers=headers)
            assert result.status_code == 200, result.text
            assert result.json()["data"] == saved
    with sessions() as session:
        user = session.get(User, user_id)
        assert (user.full_name, user.phone_number) == (saved["full_name"], saved["phone_number"])
    assert client.get("/api/v1/user/me", headers=other).json()["data"]["full_name"] == "Tran Binh"


@pytest.mark.parametrize("phone", ["", "   ", "1234567", "1234567890123456", "........",
    "12......", "090abc1234", "09+01234567", "++0901234567", "٠١٢٣٤٥٦٧٨٩", "090\t1234567",
    "0" + "." * 25 + "1234567"])
def test_invalid_phone_returns_field_error_and_saves_nothing(account_api, phone):
    client, ((headers, user_id), _), sessions = account_api
    response = client.patch("/api/v1/user/me", headers=headers,
        json={"full_name": "Must not be saved", "phone_number": phone})
    assert response.status_code == 422, response.text
    body = response.json()
    assert body["success"] is False and body["data"] is None
    assert any(error["field"] == "phone_number" for error in body["errors"])
    reloaded = client.get("/api/v1/user/me", headers=headers).json()["data"]
    assert (reloaded["full_name"], reloaded["phone_number"]) == ("Nguyen An", "0901234567")
    with sessions() as session:
        user = session.get(User, user_id)
        assert (user.full_name, user.phone_number) == ("Nguyen An", "0901234567")
