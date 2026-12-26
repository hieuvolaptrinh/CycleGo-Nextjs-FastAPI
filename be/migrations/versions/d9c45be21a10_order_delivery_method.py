"""Persist the delivery method selected at Checkout."""

from alembic import op
import sqlalchemy as sa

revision = "d9c45be21a10"
down_revision = "a177c0de0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("orders", sa.Column("delivery_method", sa.String(), nullable=False,
                                     server_default="standard"))
    op.create_check_constraint("ck_orders_delivery_method", "orders",
                               "delivery_method IN ('standard', 'express')")


def downgrade() -> None:
    op.drop_constraint("ck_orders_delivery_method", "orders", type_="check")
    op.drop_column("orders", "delivery_method")
