import os

import pytest

os.environ["ENV"] = "test"

if os.getenv("ENV") not in ["test"]:
    msg = f"ENV is not test, it is {os.getenv('ENV')}"
    pytest.exit(msg)

from fastapi.testclient import TestClient
from sqlmodel import SQLModel, create_engine

from app.core.config import configs
from app.core.container import Container
from app.main import AppCreator


def reset_db():
    if "test" not in configs.DB_NAME:
        pytest.skip("Set DB_NAME to a dedicated test database")
    engine = create_engine(configs.DATABASE_URI)
    try:
        with engine.begin() as conn:
            conn.exec_driver_sql("CREATE EXTENSION IF NOT EXISTS vector")
            SQLModel.metadata.drop_all(conn)
            SQLModel.metadata.create_all(conn)
    finally:
        engine.dispose()


@pytest.fixture
def client():
    reset_db()
    app_creator = AppCreator()
    app = app_creator.app
    with TestClient(app) as client:
        yield client


@pytest.fixture
def container():
    return Container()


@pytest.fixture
def test_name(request):
    return request.node.name


@pytest.fixture
def mail_outbox(monkeypatch):
    from app.services.mail_service import MailService
    outbox = []
    monkeypatch.setattr(configs, "MAILTRAP_USER", "smtp-test-user")
    monkeypatch.setattr(configs, "MAILTRAP_PASS", "smtp-test-password")
    monkeypatch.setattr(MailService, "send_code", lambda self, email, code, purpose:
                        outbox.append({"email": email, "code": code, "purpose": purpose}))
    monkeypatch.setattr(MailService, "send_message", lambda self, message: None)
    return outbox
