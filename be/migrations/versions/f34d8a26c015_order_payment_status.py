"""Add the payment state expected by the order model."""

from alembic import op
import sqlalchemy as sa

revision = "f34d8a26c015"
down_revision = "d9c45be21a10"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "orders", sa.Column("payment_status", sa.String(), server_default="UNPAID", nullable=False)
    )
    # Prefer confirmed payments or refunds over newer failed or pending attempts.
    op.execute(sa.text("""
        WITH payment_states AS (
            SELECT DISTINCT ON (order_id) order_id,
                CASE upper(status) WHEN 'SUCCEEDED' THEN 'PAID' ELSE upper(status) END AS status
            FROM payments
            ORDER BY order_id, (upper(status) IN ('PAID', 'SUCCEEDED', 'REFUNDED')) DESC, id DESC
        ), order_states AS (
            SELECT o.id, CASE
                WHEN p.status IN ('PAID', 'REFUNDED') THEN p.status
                WHEN upper(o.status) IN ('PAID', 'PROCESSING', 'SHIPPING', 'COMPLETED') THEN 'PAID'
                WHEN p.status IN ('FAILED', 'EXPIRED') THEN p.status
                ELSE 'UNPAID'
            END AS payment_status
            FROM orders AS o
            LEFT JOIN payment_states AS p ON p.order_id = o.id
        )
        UPDATE orders AS o SET payment_status = s.payment_status
        FROM order_states AS s
        WHERE s.id = o.id AND s.payment_status <> 'UNPAID'
    """))
    op.create_check_constraint(
        "ck_orders_payment_status", "orders",
        "payment_status IN ('UNPAID', 'PAID', 'FAILED', 'EXPIRED', 'REFUNDED')",
    )


def downgrade() -> None:
    op.drop_constraint("ck_orders_payment_status", "orders", type_="check")
    op.drop_column("orders", "payment_status")
