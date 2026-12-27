"""Keep the cancellation reason with its admin audit entry."""

from alembic import op
import sqlalchemy as sa


revision = "b521ca7ce110"
down_revision = "f61cb0e7a802"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("order_status_history", sa.Column("reason", sa.String(500), nullable=True))


def downgrade() -> None:
    op.drop_column("order_status_history", "reason")
