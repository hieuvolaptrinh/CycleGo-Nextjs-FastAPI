"""Periodically reconcile the product catalog with the RAG index."""

import logging
import signal
from threading import Event

from sqlalchemy import create_engine, text
from sqlalchemy.pool import NullPool

from app.core.config import configs
from app.core.container import Container
from app.model import shop  # noqa: F401 - register foreign-key targets outside FastAPI
from app.services.rag_service import RagService

logger = logging.getLogger(__name__)
LOCK = text("SELECT pg_try_advisory_lock(hashtext('cyclego.rag.catalog'))")


def run_cycle(engine, service: RagService, batch_size: int, cursor: int, stop: Event) -> int:
    # NullPool closes this dedicated connection (and its session lock) even on errors.
    # Autocommit avoids holding a transaction open during remote embedding calls.
    with engine.connect() as connection:
        if not connection.scalar(LOCK):
            logger.info("Another scheduler is syncing the catalog")
            return cursor
        removed = service.repository.remove_inactive_catalog()
        documents, changed = service.catalog_changes()
        # Rotate past persistent errors so they cannot starve later products.
        ids = sorted(doc.catalog_product_id for doc in changed)
        start = next((i for i, key in enumerate(ids) if key > cursor), 0)
        updated = attempted = 0
        for product_id in (ids[start:] + ids[:start])[:batch_size]:
            if stop.is_set():
                break
            updated += int(service.sync_product(product_id, admin_id=None))
            attempted += 1
            cursor = product_id
        if attempted or removed:
            service.repository.event("sync", "scheduler", skus=updated)
        logger.info("Catalog total=%d changed=%d attempted=%d updated=%d removed=%d",
                    len(documents), len(ids), attempted, updated, removed)
        return cursor


def main():
    logging.basicConfig(level=logging.INFO)
    stop = Event()
    signal.signal(signal.SIGTERM, lambda *_: stop.set())
    signal.signal(signal.SIGINT, lambda *_: stop.set())
    if not configs.RAG_AUTO_SYNC_ENABLED:
        logger.info("RAG scheduler disabled")
        stop.wait()  # Stay idle under Docker restart: unless-stopped.
        return
    engine = create_engine(configs.DATABASE_URI, poolclass=NullPool, isolation_level="AUTOCOMMIT")
    service = Container().rag_service()
    cursor = 0
    while not stop.is_set():
        try:
            cursor = run_cycle(engine, service, configs.RAG_SYNC_BATCH_SIZE, cursor, stop)
        except Exception as exc:
            logger.error("Catalog scan failed (%s), retrying next cycle", type(exc).__name__)
        stop.wait(configs.RAG_SYNC_INTERVAL_MINUTES * 60)


if __name__ == "__main__":
    main()
