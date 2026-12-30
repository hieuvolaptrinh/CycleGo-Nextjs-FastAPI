"""Giới hạn ưu đãi theo SKU, giữ nguyên định danh biến thể."""
import sqlalchemy as sa
from alembic import op

revision = "ce0100000003"
down_revision = "ce0100000002"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "promotion_variants",
        sa.Column("promotion_id", sa.Integer(), sa.ForeignKey("promotions.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("variant_id", sa.Integer(), sa.ForeignKey("product_variants.id"), primary_key=True),
    )


def downgrade():
    op.drop_table("promotion_variants")
