import pytest
from sqlalchemy import func, select

from app.core.config import configs
from app.main import db
from app.model.brand import Brand
from app.model.category import Category
from app.model.product import Product
from app.model.user import User

URL = "/api/v1/admin/brands"


@pytest.fixture
def users(client, monkeypatch, mail_outbox):
    monkeypatch.setattr(configs, "SECRET_KEY", "brand-test-only-signing-key")
    result = {}
    for role in ("admin", "customer"):
        email = f"{role}@example.com"
        assert client.post("/api/v1/auth/sign-up", data={
            "email": email, "password": "test-password", "phone_number": "0123456789",
        }).status_code == 201
        verified = client.post("/api/v1/auth/verify-email", json={
            "email": email, "code": mail_outbox[-1]["code"],
        })
        assert verified.status_code == 200
        data = verified.json()["data"]
        with db.session() as session:
            user = session.get(User, data["user_info"]["id"])
            user.role = role
            session.commit()
        if role == "admin":
            data = client.post("/api/v1/auth/sign-in", json={
                "email": email, "password": "test-password",
            }).json()["data"]
        result[role] = {"Authorization": f"Bearer {data['access_token']}"}
    return result


def create(client, users, name="Giant", slug="giant"):
    response = client.post(URL, headers=users["admin"], json={"name": name, "slug": slug})
    assert response.status_code == 200, response.text
    return response.json()["data"]


@pytest.mark.parametrize("role,expected", [(None, 401), ("customer", 403)])
def test_brand_permissions_cannot_change_database(client, users, role, expected):
    item = create(client, users)
    headers = users[role] if role else {}
    for method, path, body in [
        ("GET", URL, None),
        ("POST", URL, {"name": "Trek", "slug": "trek"}),
        ("PATCH", f"{URL}/{item['id']}", {"name": "Changed"}),
        ("DELETE", f"{URL}/{item['id']}", None),
    ]:
        assert client.request(method, path, headers=headers, json=body).status_code == expected
    with db.session() as session:
        assert session.scalar(select(func.count()).select_from(Brand)) == 1
        assert session.get(Brand, item["id"]).name == "Giant"


def test_brand_crud_duplicate_and_search(client, users):
    first = create(client, users, "Giant", "giant")
    second = create(client, users, "Trek", "trek")

    assert client.post(URL, headers=users["admin"], json={"name": " giant ", "slug": "giant-2"}).status_code == 409
    assert client.post(URL, headers=users["admin"], json={"name": "Other", "slug": "trek"}).status_code == 409
    assert client.patch(f"{URL}/{second['id']}", headers=users["admin"], json={"name": "GIANT"}).status_code == 409

    patched = client.patch(f"{URL}/{second['id']}", headers=users["admin"], json={"name": "Trek Bikes"})
    assert patched.status_code == 200
    assert patched.json()["data"]["name"] == "Trek Bikes"

    filtered = client.get(URL, headers=users["admin"], params={"q": "bikes"}).json()["data"]
    assert [b["id"] for b in filtered] == [second["id"]]

    assert client.delete(f"{URL}/{second['id']}", headers=users["admin"]).status_code == 200
    assert [b["id"] for b in client.get(URL, headers=users["admin"]).json()["data"]] == [first["id"]]


def test_brand_in_use_cannot_be_deleted(client, users):
    item = create(client, users, "Specialized", "specialized")
    with db.session() as session:
        category = Category(name="Xe đua", slug="xe-dua")
        session.add(category)
        session.flush()
        session.add(Product(
            category_id=category.id,
            brand_id=item["id"],
            name="Allez",
            slug="allez",
            product_type="bicycle",
            is_active=True,
        ))
        session.commit()

    response = client.delete(f"{URL}/{item['id']}", headers=users["admin"])
    assert response.status_code == 409
    assert "1" in response.json()["message"]
    brands = client.get(URL, headers=users["admin"]).json()["data"]
    assert brands[0]["product_count"] == 1
