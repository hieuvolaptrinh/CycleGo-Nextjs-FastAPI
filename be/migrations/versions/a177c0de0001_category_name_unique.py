"""VH02 enforce case-insensitive category names for concurrent admin writes."""

from alembic import op
import sqlalchemy as sa

revision = "a177c0de0001"
down_revision = "c735e0b2a419"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Existing duplicates must be resolved explicitly before running this migration.
    op.create_index(
        "uq_categories_name_normalized", "categories",
        [sa.text("lower(btrim(name))")], unique=True,
    )


def downgrade() -> None:
    op.drop_index("uq_categories_name_normalized", table_name="categories")
