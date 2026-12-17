"""Release expired stock holds with `python -m app.expire_inventory`."""

from argparse import ArgumentParser

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.core.config import configs
from app.model import shop  # noqa: F401 -- register foreign-key targets for the standalone worker
from app.services.inventory_service import InventoryService


def main() -> None:
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--limit", type=int, default=100)
    args = parser.parse_args()
    if args.limit < 1:
        parser.error("--limit must be positive")

    engine = create_engine(configs.DATABASE_URI)
    released = 0
    with Session(engine) as session:
        inventory = InventoryService(session)
        for _ in range(args.limit):
            with session.begin():
                if inventory.expire_next() is None:
                    break
            released += 1
    print(f"Released expired stock for {released} order(s).")


if __name__ == "__main__":
    main()
