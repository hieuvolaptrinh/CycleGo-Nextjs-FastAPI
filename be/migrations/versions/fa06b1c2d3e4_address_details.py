"""TK06: retain structured delivery address fields used by account and checkout."""
from alembic import op
import sqlalchemy as sa

revision = "fa06b1c2d3e4"
down_revision = "d92f761bc813"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("user_addresses", sa.Column("label", sa.String(60), nullable=False, server_default="Home"))
    op.add_column("user_addresses", sa.Column("city", sa.String(100), nullable=False, server_default=""))
    op.add_column("user_addresses", sa.Column("postal_code", sa.String(20), nullable=True))


def downgrade():
    op.drop_column("user_addresses", "postal_code")
    op.drop_column("user_addresses", "city")
    op.drop_column("user_addresses", "label")
