"""Run from be with python -m catalog_demo.seed_local. Local demo only."""

from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.core.config import configs
from catalog_demo.import_catalog import GALLERY, PUBLIC, demo_items, save_demo


def load_demo(session):
    items = demo_items("/local-demo")
    for _, _, key, image in items:
        path = PUBLIC / "local-demo" / key
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.exists():
            path.write_bytes(image)
        elif path.read_bytes() != image:
            raise ValueError(f"Image conflict: {path}")
    for url in GALLERY:
        if not (PUBLIC / url.lstrip("/")).is_file():
            raise FileNotFoundError(url)
    return save_demo(session, items, True, GALLERY)


if __name__ == "__main__":
    url = make_url(configs.DATABASE_URI)
    if (url.host, url.port, url.database) != ("127.0.0.1", 15432, "cyclego"):
        raise SystemExit("Expected local CycleGo demo database")
    with Session(create_engine(url)) as session, session.begin():
        load_demo(session)
