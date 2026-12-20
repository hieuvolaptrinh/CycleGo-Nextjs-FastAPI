"""Add the admin order-status audit trail used by MC08."""

import sqlalchemy as sa
from alembic import op


revision = "e9c6a1d0b8f2"
down_revision = "c81d4a902e11"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "order_status_history",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("order_id", sa.Integer(), nullable=False),
        sa.Column("previous_status", sa.String(), nullable=False),
        sa.Column("next_status", sa.String(), nullable=False),
        sa.Column("changed_by_user_id", sa.Integer(), nullable=False),
        sa.Column(
            "changed_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "previous_status <> next_status",
            name="ck_order_status_history_transition",
        ),
        sa.ForeignKeyConstraint(["order_id"], ["orders.id"]),
        sa.ForeignKeyConstraint(["changed_by_user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_order_status_history_order_id"),
        "order_status_history",
        ["order_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_order_status_history_changed_by_user_id"),
        "order_status_history",
        ["changed_by_user_id"],
        unique=False,
    )


def downgrade():
    op.drop_index(
        op.f("ix_order_status_history_changed_by_user_id"),
        table_name="order_status_history",
    )
    op.drop_index(
        op.f("ix_order_status_history_order_id"),
        table_name="order_status_history",
    )
    op.drop_table("order_status_history")
