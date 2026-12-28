"""Release expired stock holds with `python -m app.expire_inventory`."""

from argparse import ArgumentParser
from datetime import timedelta

from loguru import logger
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import configs
from app.core.exceptions_handler import AppError
from app.model import shop  # noqa: F401 -- register foreign-key targets for the standalone worker
from app.model.order import Order
from app.repository.order_repository import OrderRepository
from app.services.inventory_service import InventoryService
from app.services.mail_service import MailService
from app.services.order_email_service import OrderEmailService


def main() -> None:
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--limit", type=int, default=100)
    args = parser.parse_args()
    if args.limit < 1:
        parser.error("--limit must be positive")

    engine = create_engine(configs.DATABASE_URI)
    sessions = sessionmaker(engine)
    email = OrderEmailService(OrderRepository(sessions), MailService())
    released = 0
    cursor = 0
    for _ in range(args.limit):
        paid_code = None
        with sessions.begin() as session:
            inventory = InventoryService(session)
            order_id = inventory.repository.lock_expiring_order("held", cursor)
            if order_id is None:
                break
            cursor = order_id
            try:
                with session.begin_nested():
                    inventory.expire_locked(order_id)
            except AppError as exc:
                deadline = min(h.expires_at for h in inventory.repository.reservations(order_id))
                overdue = inventory.repository.database_time() - deadline
                logger.log("ERROR" if overdue >= timedelta(minutes=5) else "WARNING",
                           "order_id={} expiry_deferred={} overdue_seconds={}",
                           order_id, exc.detail, int(overdue.total_seconds()))
                continue
            order = session.get(Order, order_id)
            if order.status == "PAID":
                paid_code = order.order_code
        if paid_code:
            email.deliver(paid_code)
        else:
            released += 1
    print(f"Released expired stock for {released} order(s).")


if __name__ == "__main__":
    main()
