import pytest
from sqlalchemy import create_engine, func, select
from sqlmodel import SQLModel

from app.core.config import configs
from app.model.promotion import Promotion
from app.model.promotion_product import PromotionProduct
from app.model.vip_tier import VipTier
from app.seed_shop import seed_catalog, seed_promotions


@pytest.fixture
def engine():
    if not configs.DB_NAME.endswith("_test"):
        pytest.skip("Set DB_NAME to a dedicated PostgreSQL database ending in _test")
    engine = create_engine(configs.DATABASE_URI)
    with engine.begin() as conn:
        conn.exec_driver_sql("CREATE EXTENSION IF NOT EXISTS vector")
        SQLModel.metadata.drop_all(conn)
        SQLModel.metadata.create_all(conn)
    yield engine
    engine.dispose()


def run_seed(engine) -> None:
    with engine.begin() as conn:
        bicycle_id, helmet_id = seed_catalog(conn)
        seed_promotions(conn, bicycle_id, helmet_id)


def count(engine, model) -> int:
    with engine.connect() as conn:
        return conn.execute(select(func.count()).select_from(model.__table__)).scalar_one()


def test_seed_promotions_creates_expected_rows(engine):
    run_seed(engine)

    assert count(engine, VipTier) == 2  # MEMBER (default) and VIP1
    assert count(engine, Promotion) == 3
    assert count(engine, PromotionProduct) == 3

    with engine.connect() as conn:
        rows = {
            row.name: row
            for row in conn.execute(
                select(
                    Promotion.__table__.c.name,
                    Promotion.__table__.c.kind,
                    Promotion.__table__.c.discount_type,
                    Promotion.__table__.c.discount_value,
                    Promotion.__table__.c.vip_tier_id,
                )
            )
        }
        vip_tier_id = conn.execute(
            select(VipTier.__table__.c.id).where(VipTier.__table__.c.code == "VIP1")
        ).scalar_one()

    assert rows["Sale 10% Trail X1"].kind == "sale"
    assert rows["Sale 10% Trail X1"].discount_type == "percent"
    assert rows["Sale 10% Trail X1"].discount_value == 1000
    assert rows["Combo xe + mũ Trail"].kind == "combo"
    assert rows["Combo xe + mũ Trail"].discount_type == "fixed"
    assert rows["Combo xe + mũ Trail"].discount_value == 200_000
    assert rows["VIP1 giảm 5%"].kind == "vip"
    assert rows["VIP1 giảm 5%"].discount_type == "percent"
    assert rows["VIP1 giảm 5%"].discount_value == 500
    assert rows["VIP1 giảm 5%"].vip_tier_id == vip_tier_id


def test_seed_promotions_is_idempotent(engine):
    run_seed(engine)
    run_seed(engine)

    assert count(engine, VipTier) == 2  # MEMBER (default) and VIP1
    assert count(engine, Promotion) == 3
    assert count(engine, PromotionProduct) == 3
