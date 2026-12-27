"""One confirmation email per paid order (MH07, MH08)."""

import sqlalchemy as sa
from alembic import op

revision = "f61cb0e7a802"
down_revision = "e02a4a947f11"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "order_email_notifications",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("order_id", sa.Integer(), sa.ForeignKey("orders.id"), nullable=False, unique=True),
        sa.Column("recipient_email", sa.String(255)),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("attempt_count", sa.Integer(), nullable=False),
        sa.Column("last_error", sa.String()),
        sa.Column("sent_at", sa.DateTime(timezone=True)),
        sa.CheckConstraint("status IN ('PENDING','SENDING','SENT','FAILED')", name="ck_order_email_status"),
    )


def downgrade():
    op.drop_table("order_email_notifications")
