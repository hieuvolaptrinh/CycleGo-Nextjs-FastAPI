from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy import func, select

from app.core.config import configs
from app.core.exceptions_handler import ConflictError
from app.main import db, container
from app.model.category import Category
from app.model.product import Product
from app.model.user import User
from app.schema.admin_category_schema import AdminCategoryCreate

URL = "/api/v1/admin/categories"


@pytest.fixture
def users(client, monkeypatch, mail_outbox):
    monkeypatch.setattr(configs, "SECRET_KEY", "category-test-only-signing-key")
    result = {}
    for role in ("admin", "customer"):
        email = f"{role}@example.com"
        response = client.post("/api/v1/auth/sign-up", data={
            "email": email, "password": "test-password", "phone_number": "0123456789",
        })
        assert response.status_code == 201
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
            data = client.post("/api/v1/auth/sign-in", json={"email": email, "password": "test-password"}).json()["data"]
        result[role] = {"Authorization": f"Bearer {data['access_token']}"}
    return result


def create(client, users, name="Xe", slug="xe"):
    response = client.post(URL, headers=users["admin"], json={"name": name, "slug": slug})
    assert response.status_code == 200, response.text
    return response.json()["data"]


def test_create_update_public_read_and_empty_delete(client, users, monkeypatch):
    audit = []
    monkeypatch.setattr("app.services.admin_category_service.log_admin_change",
                        lambda *args: audit.append(args))
    item = create(client, users)
    assert item["product_count"] == 0
    response = client.patch(f"{URL}/{item['id']}", headers=users["admin"],
                            json={"name": "Xe địa hình"})
    assert response.status_code == 200
    assert response.json()["data"]["slug"] == "xe"
    public = client.get("/api/v1/categories").json()["data"]
    assert any(row["id"] == item["id"] and row["name"] == "Xe địa hình" for row in public)
    assert client.delete(f"{URL}/{item['id']}", headers=users["admin"]).status_code == 200
    with db.session() as session:
        assert session.get(Category, item["id"]) is None
    assert client.get(URL, headers=users["admin"]).json()["data"]["total"] == 0
    assert all(row["id"] != item["id"] for row in client.get("/api/v1/categories").json()["data"])
    assert [entry[1] for entry in audit] == ["create", "update", "delete"]
    assert all(entry[2:] == ("category", item["id"]) for entry in audit)


def test_nonempty_delete_preserves_inactive_products_and_category(client, users):
    item = create(client, users)
    with db.session() as session:
        product = Product(category_id=item["id"], name="Xe A", slug="xe-a",
                          product_type="bicycle", is_active=False)
        session.add(product)
        session.commit()
        product_id = product.id
    response = client.delete(f"{URL}/{item['id']}", headers=users["admin"])
    assert response.status_code == 409
    assert "1" in response.json()["message"]
    with db.session() as session:
        assert session.get(Category, item["id"]) is not None
        assert session.get(Product, product_id).category_id == item["id"]
    page = client.get(URL, headers=users["admin"]).json()["data"]
    assert page["items"][0]["product_count"] == 1


@pytest.mark.parametrize("role,expected", [(None, 401), ("customer", 403)])
def test_permissions_cannot_change_database(client, users, role, expected):
    item = create(client, users)
    headers = users[role] if role else {}
    for method, path, body in [
        ("GET", URL, None),
        ("POST", URL, {"name": "Other", "slug": "other"}),
        ("PATCH", f"{URL}/{item['id']}", {"name": "Changed"}),
        ("DELETE", f"{URL}/{item['id']}", None),
    ]:
        assert client.request(method, path, headers=headers, json=body).status_code == expected
    with db.session() as session:
        assert session.scalar(select(func.count()).select_from(Category)) == 1
        assert session.get(Category, item["id"]).name == "Xe"


def test_duplicates_rollback_and_never_log_failed_changes(client, users, monkeypatch):
    first = create(client, users)
    second = create(client, users, "Other", "other")
    audit = []
    monkeypatch.setattr("app.services.admin_category_service.log_admin_change",
                        lambda *args: audit.append(args))
    for payload in [{"name": " xe ", "slug": "another"}, {"name": "Another", "slug": "xe"}]:
        assert client.post(URL, headers=users["admin"], json=payload).status_code == 409
    assert client.patch(f"{URL}/{second['id']}", headers=users["admin"],
                        json={"name": first["name"]}).status_code == 409
    with db.session() as session:
        assert session.get(Category, second["id"]).name == "Other"
        assert session.scalar(select(func.count()).select_from(Category)) == 2
    assert audit == []


def test_pagination_validation_and_missing_category(client, users):
    create(client, users, "B", "b")
    create(client, users, "A", "a")
    page = client.get(URL+"?page=2&page_size=1", headers=users["admin"]).json()["data"]
    assert page["total"] == 2 and page["items"][0]["name"] == "B"
    for query in ("?page=0", "?page_size=101", f"?q={'a' * 101}"):
        assert client.get(URL+query, headers=users["admin"]).status_code == 422
    assert client.patch(URL+"/99999", headers=users["admin"], json={"name": "X"}).status_code == 404
    assert client.delete(URL+"/99999", headers=users["admin"]).status_code == 404
    assert client.post(URL, headers=users["admin"], json={"name": " ", "slug": "a"}).status_code == 422


def test_search_filters_by_name_or_slug_across_pages_and_escapes_wildcards(client, users):
    create(client, users, "Alpha Bike", "alpha-bike")
    create(client, users, "Beta Gear", "beta-gear")
    page_two_item = create(client, users, "Zeta Helmet 100%", "zeta-helmet")

    first_page = client.get(f"{URL}?page=1&page_size=2", headers=users["admin"]).json()["data"]
    assert first_page["total"] == 3
    assert all(item["id"] != page_two_item["id"] for item in first_page["items"])

    by_name = client.get(
        URL, headers=users["admin"], params={"q": "  ZETA  ", "page": 1, "page_size": 2},
    ).json()["data"]
    assert by_name["total"] == 1
    assert [item["id"] for item in by_name["items"]] == [page_two_item["id"]]

    by_slug = client.get(
        URL, headers=users["admin"], params={"q": "BETA-GEAR"},
    ).json()["data"]
    assert by_slug["total"] == 1
    assert by_slug["items"][0]["slug"] == "beta-gear"

    literal_percent = client.get(
        URL, headers=users["admin"], params={"q": "100%"},
    ).json()["data"]
    assert literal_percent["total"] == 1
    assert literal_percent["items"][0]["id"] == page_two_item["id"]

    blank_query = client.get(
        URL, headers=users["admin"], params={"q": "   "},
    ).json()["data"]
    assert blank_query["total"] == 3


def test_concurrent_duplicate_names_create_exactly_one_row(client, users):
    def attempt(slug):
        try:
            container.admin_category_service().create(
                AdminCategoryCreate(name="Concurrent", slug=slug), admin_id=1,
            )
            return 200
        except ConflictError:
            return 409
    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes = list(pool.map(attempt, ["concurrent-a", "concurrent-b"]))
    assert sorted(outcomes) == [200, 409]
    with db.session() as session:
        assert session.scalar(select(func.count()).select_from(Category)) == 1


def test_delete_waits_for_concurrent_product_insert(client, users):
    from threading import Event
    from sqlalchemy import text

    item = create(client, users)
    started = Event()

    def delete():
        started.set()
        try:
            container.admin_category_service().delete(item["id"], admin_id=1)
            return 200
        except ConflictError:
            return 409

    with ThreadPoolExecutor(max_workers=1) as pool:
        with db.session() as session:
            session.execute(text("SET LOCAL statement_timeout = '5s'"))
            session.add(Product(
                category_id=item["id"], name="New", slug="new", product_type="bicycle",
            ))
            session.flush()
            future = pool.submit(delete)
            assert started.wait(timeout=2)
            session.commit()
        assert future.result(timeout=10) == 409
    with db.session() as session:
        assert session.get(Category, item["id"]) is not None
        assert session.scalar(select(func.count()).select_from(Product)) == 1
